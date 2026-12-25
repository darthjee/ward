import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import useCategoryList from '../../../../../../../../../assets/js/components/resources/bank/categories/pages/hooks/useCategoryList.js';
import {
  DEFAULT_OWNER_CONTEXT, OwnerContext,
} from '../../../../../../../../../assets/js/components/common/ownerContext/hooks/useOwnerContext.js';
import { installFakeWindow, uninstallFakeWindow } from '../../../../../../../../support/fakeWindow.js';

const ORG = { kind: 'organization', orgId: 5 };

function probe(context = DEFAULT_OWNER_CONTEXT.context, role = 'owner') {
  let result;
  const Probe = () => {
    result = useCategoryList();
    return null;
  };

  renderToStaticMarkup(React.createElement(
    OwnerContext.Provider,
    { value: { ...DEFAULT_OWNER_CONTEXT, context, userId: 1, role } },
    React.createElement(Probe),
  ));

  return result;
}

describe('useCategoryList', () => {
  afterEach(() => {
    uninstallFakeWindow();
  });

  it('starts loading in the route context, archived hidden', () => {
    expect(probe(ORG)).toEqual(jasmine.objectContaining({
      context: ORG, categories: null, loadError: null, actionError: null, archived: false, notFound: false,
    }));
  });

  it('lets an owner or admin manage categories, but not a user', () => {
    expect(probe(ORG, 'owner').canManageAccounts).toBeTrue();
    expect(probe(ORG, 'admin').canManageAccounts).toBeTrue();
    expect(probe(ORG, 'user').canManageAccounts).toBeFalse();
  });

  it('lets an owner or admin delete, but not a user', () => {
    expect(probe(ORG, 'admin').canDelete).toBeTrue();
    expect(probe(ORG, 'user').canDelete).toBeFalse();
  });

  it('reads ?archived=true from the hash', () => {
    installFakeWindow({ location: { hash: '#/bank/categories?archived=true' } });

    expect(probe().archived).toBeTrue();
  });

  it('wires reload, Retry and dismiss', () => {
    const { handlers, reload } = probe();

    expect(() => reload()).not.toThrow();
    expect(() => handlers.onRetry()).not.toThrow();
    expect(() => handlers.onDismiss()).not.toThrow();
    expect(() => handlers.onDismissAction()).not.toThrow();
    expect(() => handlers.onRetryAction()).not.toThrow();
    expect(() => handlers.onDelete({ id: 1 })).not.toThrow();
    expect(() => handlers.onCancelDelete()).not.toThrow();
  });
});
