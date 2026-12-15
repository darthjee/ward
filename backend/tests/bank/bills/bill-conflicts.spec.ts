import { billPaymentTransaction } from '../../../src/bank/bills/bill-conflicts.js';
import { ErrorCodes } from '../../../src/core/http/error-codes.js';

describe('bill conflicts', () => {
  it('builds the BILL_PAYMENT_TRANSACTION 409', () => {
    const error = billPaymentTransaction();

    expect(error.getStatus()).toBe(409);
    expect(ErrorCodes.BILL_PAYMENT_TRANSACTION).toBe('BILL_PAYMENT_TRANSACTION');
    expect(error.getResponse()).toEqual({
      code: 'BILL_PAYMENT_TRANSACTION',
      message: 'Undo the payment from the bill instead',
    });
  });
});
