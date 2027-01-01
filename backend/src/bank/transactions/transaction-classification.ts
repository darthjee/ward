/** The movement classifications of an investment transaction. */
export const TRANSACTION_CLASSIFICATIONS = ['application', 'withdrawal', 'yield', 'other'] as const;

/** One of {@link TRANSACTION_CLASSIFICATIONS}. */
export type TransactionClassification = (typeof TRANSACTION_CLASSIFICATIONS)[number];

/** The only account type whose transactions are classified. */
export const INVESTMENT_ACCOUNT_TYPE = 'investment';

/** What a `NULL` stored value of an investment row reads as. */
export const DEFAULT_CLASSIFICATION: TransactionClassification = 'other';

/**
 * @param {string} accountType - The type of the row's account.
 * @returns {boolean} Whether rows of that account carry a classification.
 */
export function isClassifiedAccountType(accountType: string): boolean {
  return accountType === INVESTMENT_ACCOUNT_TYPE;
}

/**
 * The value to store on a new row: investment rows are always classified,
 * other accounts' rows never are.
 *
 * @param {string} accountType - The type of the row's account.
 * @param {TransactionClassification} [value] - The value of an investment row (default: `other`).
 * @returns {TransactionClassification | null} The column value.
 */
export function storedClassification(
  accountType: string,
  value: TransactionClassification = DEFAULT_CLASSIFICATION,
): TransactionClassification | null {
  return isClassifiedAccountType(accountType) ? value : null;
}

/**
 * The `classification` part of a transaction object: present (never `null`) on
 * rows of investment accounts, absent on every other one.
 *
 * @param {string} accountType - The type of the row's account.
 * @param {TransactionClassification | null | undefined} stored - The stored value.
 * @returns {{ classification?: TransactionClassification }} The part to spread into the object.
 */
export function classificationField(
  accountType: string,
  stored: TransactionClassification | null | undefined,
): { classification?: TransactionClassification } {
  return isClassifiedAccountType(accountType) ? { classification: stored ?? DEFAULT_CLASSIFICATION } : {};
}
