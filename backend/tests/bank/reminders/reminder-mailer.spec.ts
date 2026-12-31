import { eligibleOccurrences } from '../../../src/bank/reminders/reminder-eligibility.js';
import { ReminderMailer } from '../../../src/bank/reminders/reminder-mailer.js';
import { occurrence, TODAY } from '../../support/bank/reminders/reminder-setup.js';

describe('ReminderMailer', () => {
  const [debt] = eligibleOccurrences([occurrence()], TODAY, 3);
  let auth: { findReminderRecipient: jest.Mock };
  let mail: { sendEmailTemplate: jest.Mock };
  let mailer: ReminderMailer;

  beforeEach(() => {
    auth = { findReminderRecipient: jest.fn().mockResolvedValue({ email: 'a@example.com' }) };
    mail = { sendEmailTemplate: jest.fn().mockResolvedValue({ status: 'sent', method: 'native' }) };
    mailer = new ReminderMailer(auth as never, mail as never, { secret: null, frontendBaseUrl: 'https://app.example' });
  });

  it('sends the template to the current address, redacted', async () => {
    await expect(mailer.send(7, debt)).resolves.toBeNull();

    expect(auth.findReminderRecipient).toHaveBeenCalledWith(7);
    expect(mail.sendEmailTemplate).toHaveBeenCalledWith({
      to: 'a@example.com',
      template: 'bill-reminder',
      redactRecipient: true,
      variables: {
        billName: 'Loan', providerName: 'Loan', nominalDate: TODAY, amount: '500.00', currency: 'BRL',
        calendarUrl: 'https://app.example/#/bank/calendar',
      },
    });
  });

  it('says "not set" for a bill without an amount', async () => {
    await mailer.send(7, { ...debt, billName: 'Internet', providerName: 'Acme', amount: null });

    expect(mail.sendEmailTemplate.mock.calls[0][0].variables).toMatchObject({
      billName: 'Internet', providerName: 'Acme', amount: 'not set',
    });
  });

  it('reports a missing recipient without sending', async () => {
    auth.findReminderRecipient.mockResolvedValue(null);

    await expect(mailer.send(7, debt)).resolves.toBe('recipient_unavailable');
    expect(mail.sendEmailTemplate).not.toHaveBeenCalled();
  });

  it.each([
    ['thrown send', () => mail.sendEmailTemplate.mockRejectedValue(new Error('rejected'))],
    ['skipped send', () => mail.sendEmailTemplate.mockResolvedValue({ status: 'skipped', method: 'native' })],
    ['thrown recipient read', () => auth.findReminderRecipient.mockRejectedValue(new Error('db'))],
  ])('reports mail_failed for a %s', async (_label, arrange) => {
    arrange();

    await expect(mailer.send(7, debt)).resolves.toBe('mail_failed');
  });
});
