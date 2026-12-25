import { useEffect, useMemo, useState } from 'react';
import useBankAccountForm from '../../../common/form/hooks/useBankAccountForm.js';
import useManageAccountsGate from '../../../common/form/hooks/useManageAccountsGate.js';
import CategoryFormController from '../controllers/CategoryFormController.js';
import { buildCategoryLoadEffect } from '../controllers/categoryLoad.js';
import { emptyCategoryFields, fieldsFromCategory } from '../controllers/categoryFields.js';
import Router from '../../../../../../utils/routing/Router.js';
import { currentHash } from '../../../common/currentHash.js';
import { CATEGORIES_BASE } from '../../../common/sections.js';

/**
 * Read the category id of the edit page's route. Exported for specs.
 *
 * @param {boolean} edit - Whether this is the edit page.
 * @param {string} [hash] - The window location hash.
 * @returns {string|undefined} The id (`undefined` on the new page or when missing).
 */
export function readCategoryId(edit, hash = currentHash()) {
  if (!edit) {
    return undefined;
  }

  return Router.extractContextParams(`${CATEGORIES_BASE}/:categoryId/edit`, hash).categoryId;
}

/**
 * Build the submit handlers of a category form. Exported so specs can run them without a React
 * renderer.
 *
 * @param {object} deps - Handler dependencies.
 * @param {CategoryFormController} deps.controller - The controller.
 * @param {object|null} deps.fields - The form fields.
 * @param {object|null} deps.category - The loaded category (edit page), or `null`.
 * @param {boolean} deps.edit - Whether this is the edit page.
 * @param {Function} deps.reload - Reloads the category.
 * @returns {{onSubmit: Function, onRetry: Function, onRetryLoad: Function}} The handlers.
 */
export function buildCategoryFormHandlers({
  controller, fields, category, edit, reload,
}) {
  const submit = () => {
    if (edit) {
      return category ? controller.update(category, fields) : undefined;
    }

    return controller.create(fields);
  };

  return {
    onSubmit: (event) => {
      event.preventDefault();
      return submit();
    },
    onRetry: submit,
    onRetryLoad: reload,
  };
}

/**
 * State and handlers of the category pages (`<ui>/bank/categories/new` and
 * `<ui>/bank/categories/:categoryId/edit`).
 *
 * @description A role that may not manage categories gets `forbidden` and the category is never
 * requested; while the role is not yet known the form stays in its loading state
 * (`fields: null`). The owner context is captured on mount.
 * @param {{edit: boolean, idPrefix: string}} options - Whether this is the edit page and the
 *   input id prefix.
 * @returns {{context: object, notFound: boolean, forbidden: boolean, cancelHref: string,
 *   state: object, handlers: object}} The owner context, whether to show Not-found or the
 *   permission message, the Cancel link, the helper state and its handlers.
 */
export default function useCategoryForm({ edit = false, idPrefix }) {
  const form = useBankAccountForm(edit ? null : emptyCategoryFields());
  const { context, setFields, setNotFound } = form;
  const { forbidden, allowed } = useManageAccountsGate();
  const [categoryId] = useState(() => readCategoryId(edit));
  const [category, setCategory] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const controller = useMemo(() => new CategoryFormController({
    context,
    setFieldErrors: form.setFieldErrors,
    setSubmitError: form.setSubmitError,
    setPending: form.setPending,
    onNotFound: () => setNotFound(true),
  }), [context, form.setFieldErrors, form.setSubmitError, form.setPending, setNotFound]);

  useEffect(() => {
    if (!edit || forbidden) {
      return undefined;
    }

    return buildCategoryLoadEffect(context, categoryId, {
      onLoaded: (loaded) => {
        setCategory(loaded);
        setLoadError(null);
        setFields((current) => current ?? fieldsFromCategory(loaded));
      },
      onNotFound: () => setNotFound(true),
      onError: setLoadError,
    })();
  }, [edit, forbidden, context, categoryId, attempt, setFields, setNotFound]);

  const loaded = !edit || Boolean(category);

  return {
    context,
    notFound: form.notFound,
    forbidden,
    cancelHref: controller.listHash(),
    state: {
      fields: loaded && allowed ? form.fields : null,
      fieldErrors: form.fieldErrors,
      submitError: form.submitError,
      loadError,
      pending: form.pending,
      idPrefix,
    },
    handlers: {
      ...form.fieldHandlers,
      ...buildCategoryFormHandlers({
        controller,
        fields: form.fields,
        category,
        edit,
        reload: () => setAttempt((value) => value + 1),
      }),
    },
  };
}
