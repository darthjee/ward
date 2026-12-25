import BankCategoryListHelper from '../../../../../../../../../assets/js/components/resources/bank/categories/pages/helpers/BankCategoryListHelper.jsx';
import ConfirmModal from '../../../../../../../../../assets/js/components/resources/bank/common/ConfirmModal.jsx';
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
  onRetry: () => undefined, onDismiss: () => undefined, onDismissAction: () => undefined, onRetryAction: () => undefined,
};

function findConfirm(state) {
  const tree = BankCategoryListHelper.render({
    categories: [], context: PERSONAL, pending: false, confirm: null, ...state,
  }, handlers);

  return tree.props.children.find((child) => child?.type === ConfirmModal);
}

function output(state = {}) {
  return renderedOutput(BankCategoryListHelper.render({
    categories: CATEGORIES,
    loadError: null,
    actionError: null,
    archived: false,
    context: PERSONAL,
    canManageAccounts: true,
    canDelete: true,
    pending: false,
    confirm: null,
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

  it('offers the row actions on each row', () => {
    const page = output();

    expect(page.containsInOrder('Actions', 'Food', 'Edit', 'Archive', 'Delete', 'Salary', 'Unarchive', 'Delete'))
      .toBeTrue();
  });

  it('shows no row actions to a user', () => {
    const page = output({ canManageAccounts: false, canDelete: false });

    expect(page.contains('Actions')).toBeFalse();
    expect(page.contains('Edit')).toBeFalse();
    expect(page.contains('Delete')).toBeFalse();
  });

  it('keeps the delete confirmation closed by default', () => {
    expect(findConfirm({}).props.show).toBeFalse();
  });

  it('names the category to delete and passes the pending flag', () => {
    const { props } = findConfirm({ confirm: CATEGORIES[0], pending: true });

    expect(props.show).toBeTrue();
    expect(props.pending).toBeTrue();
    expect(props.children).toContain('Food');
  });

  it('offers Retry on a transient action error', () => {
    const error = { ...classifyError(new TypeError('x')), retry: () => undefined };

    expect(output({ actionError: error }).contains('Retry')).toBeTrue();
  });
});
