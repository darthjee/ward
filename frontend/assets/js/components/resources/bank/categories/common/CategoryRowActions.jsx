import Button from 'react-bootstrap/cjs/Button.js';
import { CATEGORIES_BASE } from '../../common/sections.js';
import { contextHash } from '../../../../../utils/context/ownerContext.js';

/**
 * The actions of one category row: **Edit** and **Archive** / **Unarchive** (when the caller may
 * manage categories) and **Delete** (when the caller may delete). All are disabled while a
 * request is in flight.
 *
 * @param {object} props - Component props.
 * @param {object} props.category - The category.
 * @param {object} props.context - The owner context.
 * @param {boolean} props.canManage - Whether to offer Edit and Archive / Unarchive.
 * @param {boolean} props.canDelete - Whether to offer Delete.
 * @param {boolean} props.pending - Whether a request is in flight.
 * @param {{onArchive: Function, onUnarchive: Function, onDelete: Function}} props.handlers -
 *   Action handlers, each called with the category.
 * @returns {React.ReactElement|null} The actions, or `null` when none is allowed.
 */
export default function CategoryRowActions({
  category, context, canManage, canDelete, pending, handlers,
}) {
  if (!canManage && !canDelete) {
    return null;
  }

  const archived = Boolean(category.archived_at);
  const toggle = archived ? handlers.onUnarchive : handlers.onArchive;

  return (
    <div className="d-flex flex-wrap justify-content-end gap-2">
      {canManage && (
        <a
          className={`btn btn-sm btn-outline-primary${pending ? ' disabled' : ''}`}
          aria-disabled={pending}
          href={contextHash(context, `${CATEGORIES_BASE}/${category.id}/edit`)}
        >
          Edit
        </a>
      )}
      {canManage && (
        <Button size="sm" variant="outline-secondary" disabled={pending} onClick={() => toggle(category)}>
          {archived ? 'Unarchive' : 'Archive'}
        </Button>
      )}
      {canDelete && (
        <Button size="sm" variant="outline-danger" disabled={pending} onClick={() => handlers.onDelete(category)}>
          Delete
        </Button>
      )}
    </div>
  );
}
