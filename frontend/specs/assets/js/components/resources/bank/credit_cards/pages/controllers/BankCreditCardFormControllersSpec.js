import BankCreditCardNewController from '../../../../../../../../../assets/js/components/resources/bank/credit_cards/pages/controllers/BankCreditCardNewController.js';
import BankCreditCardEditController from '../../../../../../../../../assets/js/components/resources/bank/credit_cards/pages/controllers/BankCreditCardEditController.js';
import {
  creditCardFieldsFromAccount,
  emptyCreditCardFields,
} from '../../../../../../../../../assets/js/components/resources/bank/credit_cards/pages/controllers/creditCardFormFields.js';
import ApiError from '../../../../../../../../../assets/js/client/api/ApiError.js';

const ORG = { kind: 'organization', orgId: 5 };

const ACCOUNT = {
  id: 7,
  name: 'Visa',
  currency: 'BRL',
  opening_date: '2026-01-01',
  opening_balance: '0.00',
  credit_card: {
    closing_day: 3, due_day: 10, bills_from: '2026-01-01', show_in_calendar: true, paying_account: null,
  },
};

const NEW_FIELDS = { ...emptyCreditCardFields('BRL', '2026-01-01'), name: 'Visa' };

describe('bank credit card form controllers', () => {
  let options;

  beforeEach(() => {
    options = {
      context: ORG,
      setFieldErrors: jasmine.createSpy('setFieldErrors'),
      setSubmitError: jasmine.createSpy('setSubmitError'),
      setPending: jasmine.createSpy('setPending'),
      onNotFound: jasmine.createSpy('onNotFound'),
      onConflict: jasmine.createSpy('onConflict'),
      navigate: jasmine.createSpy('navigate'),
      client: {
        createCreditCard: jasmine.createSpy('createCreditCard').and.resolveTo({ id: 7 }),
        updateCreditCard: jasmine.createSpy('updateCreditCard').and.resolveTo({ id: 7 }),
      },
    };
  });

  it('creates a card and goes to its detail page', async () => {
    await new BankCreditCardNewController(options).handleSubmit(NEW_FIELDS);

    expect(options.client.createCreditCard).toHaveBeenCalledWith(ORG, jasmine.objectContaining({
      name: 'Visa', opening_balance: '0',
    }));
    expect(options.navigate).toHaveBeenCalledWith('#/orgs/5/bank/credit-cards/7');
  });

  it('sends no request while the cycle is half filled', async () => {
    await new BankCreditCardNewController(options).handleSubmit({ ...NEW_FIELDS, closing_day: '3' });

    expect(options.client.createCreditCard).not.toHaveBeenCalled();
    expect(options.setFieldErrors).toHaveBeenCalledWith({ due_day: jasmine.any(String) });
  });

  it('patches only what changed', async () => {
    const fields = { ...creditCardFieldsFromAccount(ACCOUNT), due_day: '12' };

    await new BankCreditCardEditController(options).handleSubmit('7', fields, ACCOUNT);

    expect(options.client.updateCreditCard).toHaveBeenCalledWith(ORG, '7', { credit_card: { due_day: 12 } });
  });

  it('sends only the name of an archived card', async () => {
    const archived = { ...ACCOUNT, archived_at: '2026-02-01' };
    const fields = { ...creditCardFieldsFromAccount(archived), name: 'Old' };

    await new BankCreditCardEditController(options).handleSubmit('7', fields, archived);

    expect(options.client.updateCreditCard).toHaveBeenCalledWith(ORG, '7', { name: 'Old' });
  });

  it('goes back without a request when nothing changed', async () => {
    await new BankCreditCardEditController(options).handleSubmit('7', creditCardFieldsFromAccount(ACCOUNT), ACCOUNT);

    expect(options.client.updateCreditCard).not.toHaveBeenCalled();
    expect(options.navigate).toHaveBeenCalledWith('#/orgs/5/bank/credit-cards/7');
  });

  it('shows a name clash on the field, without navigating', async () => {
    options.client.createCreditCard.and.rejectWith(new ApiError(409, 'Name taken', 'ACCOUNT_NAME_TAKEN'));
    await new BankCreditCardNewController(options).handleSubmit(NEW_FIELDS);

    expect(options.navigate).not.toHaveBeenCalled();
    expect(options.setFieldErrors.calls.mostRecent().args[0]).toEqual({ name: 'Name taken' });
  });

  it('shows a 422 in the alert, keeping the form', async () => {
    options.client.createCreditCard.and.rejectWith(new ApiError(422, 'Currency mismatch', 'CURRENCY_MISMATCH'));
    await new BankCreditCardNewController(options).handleSubmit(NEW_FIELDS);

    expect(options.navigate).not.toHaveBeenCalled();
    expect(options.setSubmitError.calls.mostRecent().args[0]).not.toBeNull();
  });
});
