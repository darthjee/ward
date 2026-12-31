/** The bill or debt occurrence whose payment created a transaction. */
export interface BillLinkResponse {
  kind: 'provider_bill' | 'bill' | 'debt';
  /** ProviderBill id, or debt Account id. */
  id: number;
  /** Live bill description or debt account name. */
  description: string;
  /** `YYYY-MM-DD`, the nominal due date. */
  due_date: string;
}

/** A BillPayment row, with its source account and (when it belongs to it) its ProviderBill. */
export interface BillLinkRow {
  payment_transaction_id: number | string | null;
  withdrawal_transaction_id: number | string | null;
  charge_transaction_id: number | string | null;
  provider_bill_id: number | string | null;
  bill_id: number | string | null;
  due_date: string;
  account_id: number | string;
  account_type: string;
  account_name: string;
  joined_bill_id: number | string | null;
  description: string | null;
}

/** The BillPayment columns referencing the transactions a payment created. */
export const REFERENCE_COLUMNS = ['payment_transaction_id', 'withdrawal_transaction_id', 'charge_transaction_id'] as const;

/**
 * Resolves the source of one BillPayment row; the first matching line wins.
 * The account type is checked because card statement payments have the same
 * key shape as debt payments.
 * @param {BillLinkRow} row - The joined row.
 * @returns {BillLinkResponse | null} The link, or `null` when the row has no linkable source.
 */
export function resolveBillLink(row: BillLinkRow): BillLinkResponse | null {
  if (row.provider_bill_id !== null) {
    return providerAccountLink('provider_bill', row);
  }

  if (row.bill_id !== null) {
    return providerAccountLink('bill', row);
  }

  if (row.account_type !== 'debt') {
    return null;
  }

  return { kind: 'debt', id: Number(row.account_id), description: row.account_name, due_date: row.due_date };
}

function providerAccountLink(kind: 'provider_bill' | 'bill', row: BillLinkRow): BillLinkResponse | null {
  if (row.account_type !== 'provider_expense' || row.joined_bill_id === null) {
    return null;
  }

  return { kind, id: Number(row.joined_bill_id), description: String(row.description), due_date: row.due_date };
}

/**
 * Pairs each transaction id with the source of the first row referencing it.
 * @param {number[]} transactionIds - The wanted transaction ids.
 * @param {BillLinkRow[]} rows - The referencing rows, ordered by BillPayment id.
 * @returns {Map<number, BillLinkResponse | null>} One entry per wanted id.
 */
export function linksOf(transactionIds: number[], rows: BillLinkRow[]): Map<number, BillLinkResponse | null> {
  return new Map(transactionIds.map((id) => {
    const match = rows.find((row) => REFERENCE_COLUMNS.some((column) => Number(row[column]) === id));

    return [id, match ? resolveBillLink(match) : null];
  }));
}
