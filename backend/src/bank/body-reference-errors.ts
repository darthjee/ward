import { UnprocessableEntityException } from '@nestjs/common';
import { ErrorCodes } from '../core/http/error-codes.js';

/**
 * The generic 422 of an account id sent in a request body
 * (`provider_account_id`, `paying_account_id`) that is unknown, of another
 * owner or context, of the wrong type, or an archived paying account. The body
 * is identical for every reason, so nothing can be probed.
 * @returns {UnprocessableEntityException} 422 "account not found".
 */
export function accountNotFoundInBody(): UnprocessableEntityException {
  return new UnprocessableEntityException({ code: ErrorCodes.ACCOUNT_NOT_FOUND, message: 'account not found' });
}

/**
 * The generic 422 of a `category_id` sent in a request body that is unknown,
 * of another owner or context, or an archived category the row does not
 * already have. The body is identical for every reason, so nothing can be
 * probed.
 * @returns {UnprocessableEntityException} 422 "category not found".
 */
export function categoryNotFoundInBody(): UnprocessableEntityException {
  return new UnprocessableEntityException({ code: ErrorCodes.CATEGORY_NOT_FOUND, message: 'category not found' });
}

/**
 * The 422 of a visible, same-owner account whose currency differs from the
 * one required (a payment writes the same amount to both accounts).
 * @returns {UnprocessableEntityException} 422 "currency mismatch".
 */
export function currencyMismatch(): UnprocessableEntityException {
  return new UnprocessableEntityException({ code: ErrorCodes.CURRENCY_MISMATCH, message: 'currency mismatch' });
}

/**
 * The 422 of a transfer whose destination is its own source account.
 * @returns {UnprocessableEntityException} 422 "transfer to the same account".
 */
export function transferSameAccount(): UnprocessableEntityException {
  return new UnprocessableEntityException({
    code: ErrorCodes.TRANSFER_SAME_ACCOUNT,
    message: 'transfer to the same account',
  });
}

/**
 * The generic 422 of a transaction id sent in a request body
 * (`counterpart_transaction_id`) that is unknown, of another owner or
 * context, on a `provider_expense` account, or on an archived account. The
 * body is identical for every reason, so nothing can be probed.
 * @returns {UnprocessableEntityException} 422 "transaction not found".
 */
export function transactionNotFoundInBody(): UnprocessableEntityException {
  return new UnprocessableEntityException({
    code: ErrorCodes.TRANSACTION_NOT_FOUND,
    message: 'transaction not found',
  });
}

/**
 * The 422 of a link whose two rows do not mirror each other (`a.amount !== -b.amount`).
 * @returns {UnprocessableEntityException} 422 "transfer amount mismatch".
 */
export function transferAmountMismatch(): UnprocessableEntityException {
  return new UnprocessableEntityException({
    code: ErrorCodes.TRANSFER_AMOUNT_MISMATCH,
    message: 'transfer amounts do not mirror each other',
  });
}
