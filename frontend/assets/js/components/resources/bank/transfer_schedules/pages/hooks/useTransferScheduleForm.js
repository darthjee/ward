import { useEffect, useMemo, useState } from 'react';
import useBankAccountForm from '../../../common/form/hooks/useBankAccountForm.js';
import useOwnerContext from '../../../../../common/ownerContext/hooks/useOwnerContext.js';
import { ACTIONS, can } from '../../../../../../utils/permissions/orgPermissions.js';
import Router from '../../../../../../utils/routing/Router.js';
import { currentHash } from '../../../common/currentHash.js';
import { TRANSFER_SCHEDULES_BASE } from '../../../common/sections.js';
import ScheduleFormController from '../controllers/ScheduleFormController.js';
import { buildScheduleFormLoadEffect } from '../controllers/scheduleFormLoad.js';
import { emptyScheduleFields, fieldsFromSchedule } from '../controllers/scheduleFields.js';
import {
  applySourceChange, destinationOptions, sourceCurrency, sourceOptions,
} from '../controllers/scheduleAccounts.js';

/**
 * Read the schedule id of the edit page's route. Exported for specs.
 *
 * @param {boolean} edit - Whether this is the edit page.
 * @param {string} [hash] - The window location hash.
 * @returns {string|undefined} The id (`undefined` on the new page or when missing).
 */
export function readScheduleId(edit, hash = currentHash()) {
  if (!edit) {
    return undefined;
  }

  return Router.extractContextParams(`${TRANSFER_SCHEDULES_BASE}/:scheduleId/edit`, hash).scheduleId;
}

/**
 * Build the handlers of a schedule form. Exported so specs can run them without a React
 * renderer.
 *
 * @param {object} deps - Handler dependencies.
 * @param {ScheduleFormController} deps.controller - The controller.
 * @param {object|null} deps.fields - The form fields.
 * @param {{accounts: Array<object>, schedule: (object|null)}|null} deps.data - The loaded data.
 * @param {boolean} deps.edit - Whether this is the edit page.
 * @param {Function} deps.setFields - Sets the form fields.
 * @param {Function} deps.onFieldChange - The plain field change handler.
 * @param {Function} deps.reload - Reloads the data.
 * @returns {{onSubmit: Function, onRetry: Function, onRetryLoad: Function,
 *   onFieldChange: Function}} The handlers.
 */
export function buildScheduleFormHandlers({
  controller, fields, data, edit, setFields, onFieldChange, reload,
}) {
  const submit = () => {
    if (!data || !fields) return undefined;

    const currency = sourceCurrency(data.accounts, fields.source_account_id, data.schedule);

    return edit ? controller.update(data.schedule, fields, currency) : controller.create(fields, currency);
  };

  return {
    onSubmit: (event) => {
      event.preventDefault();
      return submit();
    },
    onRetry: submit,
    onRetryLoad: reload,
    onFieldChange: (event) => {
      const { name, value } = event.target;

      if (name !== 'source_account_id' || !data) {
        return onFieldChange(event);
      }

      return setFields((current) => applySourceChange(current, value, data.accounts, data.schedule));
    },
  };
}

/**
 * Build the helper state of a schedule form.
 *
 * @param {object} form - The shared form state.
 * @param {{accounts: Array<object>, schedule: (object|null)}|null} data - The loaded data.
 * @returns {object} The fields, currency, account options and schedule status (all empty until
 *   loaded).
 */
export function scheduleFormView(form, data) {
  if (!data || !form.fields) {
    return { fields: null, stopped: data?.schedule?.status === 'stopped' };
  }

  const { accounts, schedule } = data;
  const sourceId = form.fields.source_account_id;

  return {
    fields: form.fields,
    stopped: schedule?.status === 'stopped',
    currency: sourceCurrency(accounts, sourceId, schedule),
    sources: sourceOptions(accounts, schedule),
    destinations: destinationOptions(accounts, schedule, sourceId),
  };
}

/**
 * State and handlers of the schedule pages (`<ui>/bank/transfer-schedules/new` and
 * `<ui>/bank/transfer-schedules/:scheduleId/edit`).
 *
 * @description Needs the `write` level: a forbidden role gets `forbidden`, and nothing is
 * requested until the role is known to be allowed (the form keeps loading). The owner context
 * is captured on mount. A `409` on edit reloads the schedule and resets the fields.
 * @param {{edit: boolean, idPrefix: string}} options - Whether this is the edit page and the
 *   input id prefix.
 * @returns {{context: object, notFound: boolean, forbidden: boolean, cancelHref: string,
 *   state: object, handlers: object}} The owner context, whether to show Not-found or the
 *   permission message, the Cancel link, the helper state and its handlers.
 */
export default function useTransferScheduleForm({ edit = false, idPrefix }) {
  const form = useBankAccountForm(null);
  const { context, setFields, setNotFound } = form;
  const { role } = useOwnerContext();
  const allowed = can(role, ACTIONS.WRITE);
  const forbidden = !allowed && role !== null && role !== undefined;
  const [scheduleId] = useState(() => readScheduleId(edit));
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const reload = () => setAttempt((value) => value + 1);
  const controller = useMemo(() => new ScheduleFormController({
    context,
    setFieldErrors: form.setFieldErrors,
    setSubmitError: form.setSubmitError,
    setPending: form.setPending,
    onNotFound: () => setNotFound(true),
    onConflict: () => {
      setFields(null);
      setData(null);
      setAttempt((value) => value + 1);
    },
  }), [context, form.setFieldErrors, form.setSubmitError, form.setPending, setFields, setNotFound]);

  useEffect(() => {
    if (!allowed) {
      return undefined;
    }

    return buildScheduleFormLoadEffect(context, edit ? scheduleId : undefined, {
      onLoaded: (loaded) => {
        if (loaded.schedule === undefined) return;

        setData(loaded);
        setLoadError(null);
        setFields((current) => current
          ?? (loaded.schedule ? fieldsFromSchedule(loaded.schedule) : emptyScheduleFields()));
      },
      onNotFound: () => setNotFound(true),
      onError: setLoadError,
    })();
  }, [allowed, edit, context, scheduleId, attempt, setFields, setNotFound]);

  return {
    context,
    notFound: form.notFound,
    forbidden,
    cancelHref: edit ? controller.detailHash(scheduleId) : controller.listHash(),
    state: {
      ...scheduleFormView(form, allowed ? data : null),
      fieldErrors: form.fieldErrors,
      submitError: form.submitError,
      loadError,
      pending: form.pending,
      edit,
      idPrefix,
    },
    handlers: {
      ...form.fieldHandlers,
      ...buildScheduleFormHandlers({
        controller,
        fields: form.fields,
        data,
        edit,
        setFields,
        onFieldChange: form.fieldHandlers.onFieldChange,
        reload: () => {
          setLoadError(null);
          reload();
        },
      }),
    },
  };
}
