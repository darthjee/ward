import { ErrorCodes } from '../../core/error-codes.js';
import { billPaymentTransaction } from '../bill-conflicts.js';

describe('bill conflicts', () => {
  it('builds the BILL_PAYMENT_TRANSACTION 409', () => {
    const error = billPaymentTransaction();

    expect(error.getStatus()).toBe(409);
    expect(error.getResponse()).toEqual({
      code: ErrorCodes.BILL_PAYMENT_TRANSACTION,
      message: 'Undo the payment from the bill instead',
    });
  });
});
