import {
  SIGN_FLIP_MESSAGE, TRANSFER_MESSAGES, transferErrorFor,
} from '../../../../../../../../../assets/js/components/resources/bank/common/transfers/controllers/transferErrors.js';
import linkedRow from '../../../../../../../../support/linkedRow.js';

function classified(attrs) {
  return {
    kind: 'conflict', code: 'OTHER', message: 'server', messages: ['server'], ...attrs,
  };
}

describe('transferErrors', () => {
  it('maps the pair codes', () => {
    expect([...TRANSFER_MESSAGES.keys()]).toEqual(['TRANSFER_COUNTERPART_CLEARED', 'ACCOUNT_ARCHIVED', 'BILL_PAYMENT_TRANSACTION']);
  });

  [
    ['TRANSFER_COUNTERPART_CLEARED', 'The other side, in Savings, is cleared — undo its statement first.'],
    ['ACCOUNT_ARCHIVED', 'The other side, in Savings, is archived.'],
    ['BILL_PAYMENT_TRANSACTION', 'Undo the payment from the bill instead.'],
  ].forEach(([code, message]) => {
    it(`replaces the message of ${code} on a linked row`, () => {
      expect(transferErrorFor(classified({ code }), linkedRow()))
        .toEqual(classified({ code, message, messages: [message] }));
    });

    [['an unlinked row', { transfer: null }], ['a row without transfer', {}], ['a create', null]]
      .forEach(([label, row]) => {
        it(`keeps ${code} unchanged for ${label}`, () => {
          const error = classified({ code });

          expect(transferErrorFor(error, row)).toBe(error);
        });
      });
  });

  it('keeps an unmapped code unchanged', () => {
    const error = classified({ code: 'TRANSACTION_CLEARED' });

    expect(transferErrorFor(error, linkedRow())).toBe(error);
  });

  [
    ['a message naming the direction', { code: 'BAD_REQUEST', messages: ['direction is fixed'] }],
    ['a message naming the sign', { code: 'BAD_REQUEST', messages: ['amount sign cannot change'] }],
    ['a code naming the direction', { code: 'TRANSFER_DIRECTION_FIXED', messages: ['no'] }],
  ].forEach(([label, attrs]) => {
    it(`explains a sign flip from ${label}`, () => {
      const result = transferErrorFor(classified({ kind: 'validation', ...attrs }), linkedRow());

      expect(result.messages).toEqual([SIGN_FLIP_MESSAGE]);
      expect(result.message).toBe("A transfer's direction cannot be changed.");
    });
  });

  it('keeps any other validation error of a linked row', () => {
    const error = classified({ kind: 'validation', code: 'BAD_REQUEST', messages: ['amount has too many decimals'] });

    expect(transferErrorFor(error, linkedRow())).toBe(error);
  });

  it('only applies the sign-flip fallback to validation errors', () => {
    const error = classified({ messages: ['direction is fixed'] });

    expect(transferErrorFor(error, linkedRow())).toBe(error);
  });

  it('keeps a sign message of an unlinked row', () => {
    const error = classified({ kind: 'validation', messages: ['direction is fixed'] });

    expect(transferErrorFor(error, {})).toBe(error);
  });
});
