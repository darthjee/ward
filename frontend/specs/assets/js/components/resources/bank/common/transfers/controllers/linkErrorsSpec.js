import {
  LINK_MESSAGES, NOT_LINKABLE_FALLBACK, NOT_LINKABLE_MESSAGES, linkErrorFor,
} from '../../../../../../../../../assets/js/components/resources/bank/common/transfers/controllers/transferErrors.js';

function classified(attrs) {
  return {
    kind: 'conflict', code: 'OTHER', message: 'server', messages: ['server'], ...attrs,
  };
}

function expectMessage(result, message) {
  expect(result.message).toBe(message);
  expect(result.messages).toEqual([message]);
}

describe('transferErrors link errors', () => {
  it('maps the link / unlink codes', () => {
    expect([...LINK_MESSAGES.keys()]).toEqual([
      'TRANSACTION_NOT_FOUND', 'TRANSFER_SAME_ACCOUNT', 'CURRENCY_MISMATCH', 'TRANSFER_AMOUNT_MISMATCH',
      'TRANSACTION_NOT_LINKED', 'ACCOUNT_ARCHIVED', 'CONCURRENT_UPDATE',
    ]);
  });

  [...LINK_MESSAGES].forEach(([code, message]) => {
    it(`replaces the message of ${code}`, () => {
      expect(linkErrorFor(classified({ code }), {})).toEqual(classified({ code, message, messages: [message] }));
    });
  });

  [
    ['already_linked', 'self', 'This transaction is already linked to a transfer.'],
    ['already_linked', 'counterpart', 'The chosen transaction is already linked to a transfer.'],
    ['payment_generated', 'self', 'This transaction is a bill payment; its link is managed by the bill.'],
    ['payment_generated', 'counterpart', 'The chosen transaction is a bill payment and cannot be linked.'],
  ].forEach(([reason, side, message]) => {
    it(`words TRANSACTION_NOT_LINKABLE for ${reason} on ${side}`, () => {
      expectMessage(linkErrorFor(classified({ code: 'TRANSACTION_NOT_LINKABLE' }), { reason, side }), message);
    });
  });

  it('has a message per reason and side', () => {
    expect(NOT_LINKABLE_MESSAGES.size).toBe(4);
  });

  it('falls back for an unknown reason', () => {
    expectMessage(
      linkErrorFor(classified({ code: 'TRANSACTION_NOT_LINKABLE' }), { reason: 'other', side: 'self' }),
      NOT_LINKABLE_FALLBACK,
    );
  });

  it('falls back without an error', () => {
    expectMessage(linkErrorFor(classified({ code: 'TRANSACTION_NOT_LINKABLE' }), undefined), NOT_LINKABLE_FALLBACK);
  });

  it('keeps an unmapped code unchanged', () => {
    const error = classified({ code: 'TRANSACTION_CLEARED' });

    expect(linkErrorFor(error, {})).toBe(error);
  });

  it('keeps a transient error unchanged', () => {
    const error = classified({ kind: 'transient', code: undefined });

    expect(linkErrorFor(error, new Error('boom'))).toBe(error);
  });
});
