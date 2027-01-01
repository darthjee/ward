/**
 * Build a ledger row linked to a transfer, for specs.
 *
 * @param {object} [counterpart] - Overrides of the counterpart.
 * @param {object} [attrs] - Overrides of the row.
 * @param {object} [transfer] - Extra keys of the transfer (e.g. `schedule_id`).
 * @returns {object} The row.
 */
export default function linkedRow(counterpart = {}, attrs = {}, transfer = {}) {
  return {
    id: 7,
    date: '2026-03-10',
    amount: '-100.00',
    balance: '900.00',
    description: 'Rainy day',
    notes: null,
    reconciliation: null,
    ...attrs,
    transfer: {
      id: 3,
      ...transfer,
      counterpart: {
        transaction_id: 8,
        account_id: 2,
        account_name: 'Savings',
        account_type: 'regular',
        account_archived: false,
        cleared: false,
        ...counterpart,
      },
    },
  };
}
