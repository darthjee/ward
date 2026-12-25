import type { CategoryKind } from './entities/category.entity.js';

/**
 * @param {bigint} amount - The signed amount, in minor units.
 * @param {CategoryKind | null} categoryKind - The kind of the row's category, `null` when it has none.
 * @returns {boolean} Whether a row of a provider-expense account is a refund: positive, with an
 *   expense-kind category.
 */
export function isRefund(amount: bigint, categoryKind: CategoryKind | null): boolean {
  return amount > 0n && categoryKind === 'expense';
}

/**
 * @param {bigint} amount - The signed amount, in minor units.
 * @param {CategoryKind | null} categoryKind - The kind of the row's category, `null` when it has none.
 * @returns {boolean} Whether a row of a provider-expense account belongs to the accountant
 *   hand-off: a charge (negative, whatever its category) or a refund.
 */
export function isHandOffRow(amount: bigint, categoryKind: CategoryKind | null): boolean {
  return amount < 0n || isRefund(amount, categoryKind);
}
