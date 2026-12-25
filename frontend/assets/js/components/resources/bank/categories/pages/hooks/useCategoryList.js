import { useEffect, useState } from 'react';
import useOwnerContext from '../../../../../common/ownerContext/hooks/useOwnerContext.js';
import useCan from '../../../../../common/ownerContext/hooks/useCan.js';
import { ACTIONS } from '../../../../../../utils/permissions/orgPermissions.js';
import { hashQuery } from '../../../../../../utils/routing/hashQuery.js';
import { currentHash } from '../../../common/currentHash.js';
import { buildCategoryListLoadEffect } from '../controllers/categoryLoad.js';

/**
 * State of the categories list page, with the *Show archived* filter read from the hash query
 * (`?archived=true`).
 *
 * @description The page is remounted on a context change (see AppHelper), so the first context
 * is kept. The load error and the row action error are separate, so the reload that follows an
 * action does not wipe the action's message.
 * @returns {{context: object, categories: (Array<object>|null), loadError: (object|null),
 *   actionError: (object|null), archived: boolean, notFound: boolean,
 *   canManageAccounts: boolean, setActionError: Function, reload: Function,
 *   handlers: {onRetry: Function, onDismiss: Function, onDismissAction: Function}}} The list
 *   state and its handlers.
 */
export default function useCategoryList() {
  const { context: routeContext } = useOwnerContext();
  const [context] = useState(routeContext);
  const [categories, setCategories] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const archived = hashQuery(currentHash()).get('archived') === 'true';
  const canManageAccounts = useCan(ACTIONS.MANAGE_ACCOUNTS);

  useEffect(() => buildCategoryListLoadEffect(context, archived, {
    onLoaded: (loaded) => {
      setCategories(loaded);
      setLoadError(null);
    },
    onNotFound: () => setNotFound(true),
    onError: setLoadError,
  })(), [context, archived, attempt]);

  const reload = () => setAttempt((value) => value + 1);
  const handlers = {
    onRetry: () => {
      setLoadError(null);
      reload();
    },
    onDismiss: () => setLoadError(null),
    onDismissAction: () => setActionError(null),
  };

  return {
    context, categories, loadError, actionError, archived, notFound, canManageAccounts,
    setActionError, reload, handlers,
  };
}
