import BankCategoryListHelper from '../../../../../../../../../assets/js/components/resources/bank/categories/pages/helpers/BankCategoryListHelper.jsx';
import { classifyError } from '../../../../../../../../../assets/js/components/resources/bank/common/bankErrors.js';
import ApiError from '../../../../../../../../../assets/js/client/api/ApiError.js';
import { renderedOutput } from '../../../../../../../../support/renderedOutput.js';

const PERSONAL = { kind: 'personal' };
const ORG = { kind: 'organization', orgId: 5 };

const CATEGORIES = [
  { id: 1, name: 'Food', kind: 'expense', archived_at: null },
  { id: 2, name: 'Salary', kind: 'income', archived_at: '2026-01-01T00:00:00.000Z' },
];

const handlers = {
  onRetry: () => undefined, onDismiss: () => undefined, onDismissAction: () => undefined,
};

function output(state = {}) {
  return renderedOutput(BankCategoryListHelper.render({
    categories: CATEGORIES,
    loadError: null,
    actionError: null,
    archived: false,
    context: PERSONAL,
    canManageAccounts: true,
    ...state,
  }, handlers));
}

describe('BankCategoryListHelper', () => {
  it('renders name and kind in the given order', () => {
    expect(output().containsInOrder('Name', 'Kind', 'Food', 'Expense', 'Salary', 'Income')).toBeTrue();
  });

  it('does not link the rows', () => {
    expect(output().containsAttribute('href', '#/bank/categories/1')).toBeFalse();
  });

  it('marks archived rows', () => {
    expect(output().containsInOrder('Salary', 'Archived')).toBeTrue();
    expect(output().containsInOrder('Food', 'Archived', 'Salary')).toBeFalse();
  });

  it('toggles the archived categories', () => {
    expect(output().containsInOrder('href="#/bank/categories?archived=true"', 'Show archived')).toBeTrue();
    expect(output({ archived: true, context: ORG }).containsInOrder(
      'href="#/orgs/5/bank/categories"', 'Hide archived',
    )).toBeTrue();
  });

  it('renders a New category button in the context', () => {
    expect(output({ context: ORG }).containsInOrder('href="#/orgs/5/bank/categories/new"', 'New category'))
      .toBeTrue();
  });

  it('renders the empty state with a create button', () => {
    const page = output({ categories: [] });

    expect(page.contains('No categories yet')).toBeTrue();
    expect(page.contains('Create a category')).toBeTrue();
    expect(page.containsTag('table')).toBeFalse();
  });

  it('hides the create buttons from a user', () => {
    expect(output({ canManageAccounts: false }).contains('New category')).toBeFalse();
    expect(output({ categories: [], canManageAccounts: false }).contains('Create a category')).toBeFalse();
  });

  it('renders a loading notice', () => {
    expect(output({ categories: null }).contains('Loading')).toBeTrue();
  });

  it('renders the load error with Retry instead of the loading notice', () => {
    const page = output({ categories: null, loadError: classifyError(new TypeError('x')) });

    expect(page.contains('Retry')).toBeTrue();
    expect(page.contains('Loading')).toBeFalse();
  });

  it('renders the action error beside the rows', () => {
    const page = output({ actionError: classifyError(new ApiError(409, 'In use', 'CATEGORY_HAS_TRANSACTIONS')) });

    expect(page.containsInOrder('In use', 'Food')).toBeTrue();
  });
});
