import CategoryRowActions from '../../../../../../../../assets/js/components/resources/bank/categories/common/CategoryRowActions.jsx';
import { renderedOutput } from '../../../../../../../support/renderedOutput.js';
import React from 'react';

const ORG = { kind: 'organization', orgId: 5 };
const ACTIVE = { id: 7, name: 'Food', archived_at: null };
const ARCHIVED = { ...ACTIVE, archived_at: '2026-01-01T00:00:00.000Z' };

describe('CategoryRowActions', () => {
  let handlers;

  beforeEach(() => {
    handlers = jasmine.createSpyObj('handlers', ['onArchive', 'onUnarchive', 'onDelete']);
  });

  function props(attrs = {}) {
    return {
      category: ACTIVE, context: ORG, canManage: true, canDelete: true, pending: false, handlers, ...attrs,
    };
  }

  const output = (attrs) => renderedOutput(React.createElement(CategoryRowActions, props(attrs)));

  function click(attrs, label) {
    const buttons = CategoryRowActions(props(attrs)).props.children.filter(Boolean);

    buttons.find((button) => button.props.children === label).props.onClick();
  }

  it('links Edit to the edit page', () => {
    expect(output().containsAttribute('href', '#/orgs/5/bank/categories/7/edit')).toBeTrue();
  });

  it('archives an active category and unarchives an archived one', () => {
    click({}, 'Archive');
    click({ category: ARCHIVED }, 'Unarchive');

    expect(handlers.onArchive).toHaveBeenCalledWith(ACTIVE);
    expect(handlers.onUnarchive).toHaveBeenCalledWith(ARCHIVED);
  });

  it('offers Delete on active and archived rows', () => {
    click({}, 'Delete');
    click({ category: ARCHIVED }, 'Delete');

    expect(handlers.onDelete.calls.allArgs()).toEqual([[ACTIVE], [ARCHIVED]]);
  });

  it('disables everything while pending', () => {
    const page = output({ pending: true });

    expect(page.containsAttribute('aria-disabled', 'true')).toBeTrue();
    expect(page.containsAttribute('disabled', '')).toBeTrue();
  });

  it('gates the actions by permission', () => {
    expect(output({ canManage: false, canDelete: false }).isEmpty()).toBeTrue();
    expect(output({ canDelete: false }).contains('Delete')).toBeFalse();
    expect(output({ canManage: false }).contains('Edit')).toBeFalse();
    expect(output({ canManage: false }).contains('Delete')).toBeTrue();
  });
});
