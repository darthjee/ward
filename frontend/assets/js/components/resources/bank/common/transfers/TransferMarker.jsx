import { counterpartHref, counterpartOf } from './controllers/transferRow.js';

/**
 * Render the arrow and counterpart name, as a link when the counterpart has a page.
 *
 * @param {string} name - The counterpart account's name.
 * @param {string|undefined} href - The counterpart's detail page.
 * @returns {React.ReactNode} The label.
 */
function renderLabel(name, href) {
  const label = `⇄ ${name}`;

  return href ? <a href={href}>{label}</a> : label;
}

/**
 * The marker of a ledger row that is one side of a transfer, naming and linking to the
 * counterpart account.
 *
 * @description An unknown or missing counterpart type gives plain text, with no link. An
 * archived counterpart gets a muted "(archived)" suffix.
 * @param {object} props - Component props.
 * @param {object} props.transaction - The ledger row (`transfer`).
 * @param {object} props.context - The owner context.
 * @returns {React.ReactElement|null} The marker, or `null` when the row is not linked.
 */
export default function TransferMarker({ transaction, context }) {
  const counterpart = counterpartOf(transaction);

  if (!counterpart) {
    return null;
  }

  return (
    <span className="badge text-bg-light ms-2">
      {renderLabel(counterpart.account_name, counterpartHref(transaction, context))}
      {counterpart.account_archived && <span className="text-muted"> (archived)</span>}
    </span>
  );
}
