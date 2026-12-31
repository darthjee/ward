import { contextHash } from '../../../../../utils/context/ownerContext.js';
import { formatDate } from '../dates.js';

const PATH_BY_KIND = new Map([
  ['provider_bill', (id) => `/bank/bills/${id}/history`],
  ['bill', (id) => `/bank/bills/${id}/history`],
  ['debt', (id) => `/bank/debts/${id}`],
]);

/**
 * The read-only marker of a ledger row produced by a bill or a debt, naming it and linking to
 * its page.
 *
 * @description A `null` or missing `bill`, or an unknown `kind`, renders nothing.
 * @param {object} props - Component props.
 * @param {object} props.transaction - The ledger row (`bill`: `{ kind, id, description,
 *   due_date }`).
 * @param {object} props.context - The owner context.
 * @returns {React.ReactElement|null} The marker, or `null` when the row has no known source.
 */
export default function BillSourceMarker({ transaction, context }) {
  const bill = transaction.bill;
  const path = PATH_BY_KIND.get(bill?.kind);

  if (!path) {
    return null;
  }

  return (
    <div>
      <a className="badge text-bg-light text-wrap text-start text-break" href={contextHash(context, path(bill.id))}>
        {`Bill: ${bill.description} · ${formatDate(bill.due_date)}`}
      </a>
    </div>
  );
}
