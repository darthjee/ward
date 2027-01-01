import Button from 'react-bootstrap/cjs/Button.js';
import { TRANSFER_SCHEDULES_BASE } from '../../common/sections.js';
import { contextHash } from '../../../../../utils/context/ownerContext.js';
import { canSkipNext } from './scheduleDates.js';

/**
 * Render one action button.
 *
 * @param {string} label - The button text.
 * @param {string} variant - The Bootstrap variant.
 * @param {boolean} pending - Whether a request is pending.
 * @param {Function} onClick - The click handler.
 * @returns {React.ReactElement} The button.
 */
function renderButton(label, variant, pending, onClick) {
  return <Button variant={variant} disabled={pending} onClick={onClick}>{label}</Button>;
}

/**
 * Render the `write` level actions of a schedule that is not stopped.
 *
 * @param {object} props - The component props.
 * @returns {React.ReactElement} The actions.
 */
function renderWriteActions(props) {
  const {
    schedule, context, pending, handlers,
  } = props;
  const active = schedule.status === 'active';
  const editHref = contextHash(context, `${TRANSFER_SCHEDULES_BASE}/${schedule.id}/edit`);

  return (
    <>
      <a className="btn btn-primary" href={editHref}>Edit</a>
      {active && renderButton('Pause', 'outline-secondary', pending, handlers.onPause)}
      {!active && renderButton('Resume', 'outline-secondary', pending, handlers.onResume)}
      {active && canSkipNext(schedule.next_occurrence)
        && renderButton('Skip next', 'outline-secondary', pending, handlers.onSkip)}
      {renderButton('Stop', 'outline-danger', pending, handlers.onStop)}
    </>
  );
}

/**
 * The action buttons of a schedule, per status and role: a stopped schedule only offers Delete.
 *
 * @param {{schedule: object, context: object, canWrite: boolean, canDelete: boolean,
 *   pending: boolean, handlers: object}} props - The schedule, owner context, permissions,
 *   in-flight flag and `onPause` / `onResume` / `onSkip` / `onStop` / `onDelete` handlers.
 * @returns {React.ReactElement|null} The buttons, or `null` when the role offers none.
 */
export default function ScheduleActions(props) {
  const {
    schedule, canWrite, canDelete, pending, handlers,
  } = props;
  const writes = canWrite && schedule.status !== 'stopped';

  if (!writes && !canDelete) {
    return null;
  }

  return (
    <div className="d-flex flex-wrap gap-2 mb-3">
      {writes && renderWriteActions(props)}
      {canDelete && renderButton('Delete', 'danger', pending, handlers.onDelete)}
    </div>
  );
}
