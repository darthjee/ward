import LedgerFormController from '../../../../../../../../../assets/js/components/resources/bank/common/detail/controllers/LedgerFormController.js';
import ApiError from '../../../../../../../../../assets/js/client/api/ApiError.js';
import linkedRow from '../../../../../../../../support/linkedRow.js';
import sessionExpiredError from '../../../../../../../../support/sessionExpiredError.js';

const VALUES = {
  date: '2000-01-01', direction: 'out', amount: '12,50', description: 'Coffee', notes: '', counterparty: '',
};
const TRANSACTION = { id: 3, description: 'Old', amount: '-1.00' };

describe('LedgerFormController', () => {
  let deps;
  let controller;

  beforeEach(() => {
    deps = {
      context: { kind: 'organization', orgId: 5 },
      accountId: '12',
      update: jasmine.createSpy('update'),
      reset: jasmine.createSpy('reset'),
      setError: jasmine.createSpy('setError'),
      reload: jasmine.createSpy('reload'),
      goToFirstPage: jasmine.createSpy('goToFirstPage'),
      reloadCategories: jasmine.createSpy('reloadCategories'),
      client: jasmine.createSpyObj('client', ['createTransaction', 'updateTransaction']),
    };
    deps.client.createTransaction.and.resolveTo({ id: 9 });
    deps.client.updateTransaction.and.resolveTo({ id: 3 });
    controller = new LedgerFormController(deps);
  });

  it('creates a transaction with a signed amount', async () => {
    await controller.submit({ editing: null, values: VALUES }, { currency: 'BRL', page: 1 });

    expect(deps.client.createTransaction).toHaveBeenCalledWith(deps.context, '12', {
      date: '2000-01-01', amount: '-12.50', description: 'Coffee',
    });
    expect(deps.update).toHaveBeenCalledWith({ pending: true });
    expect(deps.reset).toHaveBeenCalled();
  });

  describe('category', () => {
    const categories = [{ id: 1, name: 'Food', kind: 'expense', archived_at: null }];
    const form = { editing: null, values: { ...VALUES, categoryId: '1' } };
    const notFound = () => new ApiError(422, 'Category not found', 'CATEGORY_NOT_FOUND');

    it('sends the picked category', async () => {
      await controller.submit(form, { currency: 'BRL', page: 1, categories });

      expect(deps.client.createTransaction.calls.mostRecent().args[2].category_id).toBe(1);
    });

    it('omits it while the list is unavailable', async () => {
      await controller.submit(
        { editing: { ...TRANSACTION, category_id: 1 }, values: { ...VALUES, categoryId: '1' } },
        { currency: 'BRL', page: 1, categories: null },
      );

      expect('category_id' in deps.client.updateTransaction.calls.mostRecent().args[3]).toBeFalse();
    });

    it('resends the edited row\'s archived category', async () => {
      const archived = [{ ...categories[0], archived_at: '2026-01-01T00:00:00Z' }];

      await controller.submit(
        { editing: { ...TRANSACTION, category_id: 1 }, values: { ...VALUES, categoryId: '1' } },
        { currency: 'BRL', page: 1, categories: archived },
      );

      expect(deps.client.updateTransaction.calls.mostRecent().args[3].category_id).toBe(1);
    });

    it('shows CATEGORY_NOT_FOUND on the form and refetches the categories', async () => {
      deps.client.createTransaction.and.rejectWith(notFound());

      await controller.submit(form, { currency: 'BRL', page: 1, categories });

      expect(deps.update).toHaveBeenCalledWith({ error: jasmine.objectContaining({ kind: 'validation', messages: ['Category not found'] }) });
      expect(deps.reloadCategories).toHaveBeenCalled();
      expect(deps.reset).not.toHaveBeenCalled();
      expect(deps.reload).not.toHaveBeenCalled();
    });

    it('does not refetch them on another validation error', async () => {
      deps.client.createTransaction.and.rejectWith(new ApiError(400, 'Bad', 'BAD_REQUEST'));

      await controller.submit(form, { currency: 'BRL', page: 1, categories });

      expect(deps.reloadCategories).not.toHaveBeenCalled();
    });

    it('works without a categories refetch', async () => {
      deps.client.createTransaction.and.rejectWith(notFound());
      delete deps.reloadCategories;

      await new LedgerFormController(deps).submit(form, { currency: 'BRL', page: 1, categories });

      expect(deps.update).toHaveBeenCalledWith({ error: jasmine.objectContaining({ code: 'CATEGORY_NOT_FOUND' }) });
    });
  });

  it('reloads after a create on page 1', async () => {
    await controller.submit({ editing: null, values: VALUES }, { currency: 'BRL', page: 1 });

    expect(deps.reload).toHaveBeenCalled();
    expect(deps.goToFirstPage).not.toHaveBeenCalled();
  });

  it('goes to page 1 after a create on another page', async () => {
    await controller.submit({ editing: null, values: VALUES }, { currency: 'BRL', page: 3 });

    expect(deps.goToFirstPage).toHaveBeenCalled();
    expect(deps.reload).not.toHaveBeenCalled();
  });

  it('updates a transaction and reloads the current page', async () => {
    await controller.submit({ editing: TRANSACTION, values: { ...VALUES, direction: 'in' } }, { currency: 'BRL', page: 3 });

    expect(deps.client.updateTransaction).toHaveBeenCalledWith(deps.context, '12', 3, {
      date: '2000-01-01', amount: '12.50', description: 'Coffee', notes: null, counterparty: null,
    });
    expect(deps.reload).toHaveBeenCalled();
    expect(deps.goToFirstPage).not.toHaveBeenCalled();
  });

  it('keeps the values and sends nothing on client errors', async () => {
    await controller.submit({ editing: null, values: { ...VALUES, amount: '0' } }, { currency: 'BRL', page: 1 });

    expect(deps.update).toHaveBeenCalledWith({ fieldErrors: { amount: jasmine.any(String) }, error: null });
    expect(deps.client.createTransaction).not.toHaveBeenCalled();
    expect(deps.reset).not.toHaveBeenCalled();
  });

  it('resets pending on an expired session', async () => {
    deps.client.createTransaction.and.rejectWith(sessionExpiredError());

    await controller.submit({ editing: null, values: VALUES }, { currency: 'BRL', page: 1 });

    expect(deps.update.calls.mostRecent().args[0]).toEqual({ pending: false });
    expect(deps.reset).not.toHaveBeenCalled();
  });

  it('shows a 400 on the row, keeping the values', async () => {
    deps.client.createTransaction.and.rejectWith(new ApiError(400, 'Too many decimals', 'BAD_REQUEST'));

    await controller.submit({ editing: null, values: VALUES }, { currency: 'BRL', page: 1 });

    expect(deps.update).toHaveBeenCalledWith({ error: jasmine.objectContaining({ kind: 'validation', messages: ['Too many decimals'] }) });
    expect(deps.reset).not.toHaveBeenCalled();
    expect(deps.reload).not.toHaveBeenCalled();
  });

  it('shows ACCOUNT_ARCHIVED in the alert and reloads', async () => {
    deps.client.createTransaction.and.rejectWith(new ApiError(409, 'Archived', 'ACCOUNT_ARCHIVED'));

    await controller.submit({ editing: null, values: VALUES }, { currency: 'BRL', page: 1 });

    expect(deps.setError).toHaveBeenCalledWith(jasmine.objectContaining({ kind: 'conflict', code: 'ACCOUNT_ARCHIVED' }));
    expect(deps.reload).toHaveBeenCalled();
  });

  it('shows the permission message when editing a payment-generated transaction is forbidden', async () => {
    deps.client.updateTransaction.and.rejectWith(new ApiError(403, 'Forbidden', 'FORBIDDEN'));

    await controller.submit({ editing: TRANSACTION, values: VALUES }, { currency: 'BRL', page: 1 });

    const error = deps.setError.calls.mostRecent().args[0];

    expect(error.kind).toBe('forbidden');
    expect(error.messages).toEqual(["You don't have permission to do this"]);
    expect(error.retry).toBeUndefined();
  });

  it('reloads on a 404 (the reload shows Not-found for a missing account)', async () => {
    deps.client.updateTransaction.and.rejectWith(new ApiError(404, 'Not Found'));

    await controller.submit({ editing: TRANSACTION, values: VALUES }, { currency: 'BRL', page: 1 });

    expect(deps.reload).toHaveBeenCalled();
  });

  it('offers Retry on a network failure', async () => {
    deps.client.createTransaction.and.rejectWith(new TypeError('Failed to fetch'));

    await controller.submit({ editing: null, values: VALUES }, { currency: 'BRL', page: 1 });

    const error = deps.setError.calls.mostRecent().args[0];

    expect(error.kind).toBe('transient');

    deps.client.createTransaction.and.resolveTo({ id: 9 });
    await error.retry();

    expect(deps.client.createTransaction.calls.count()).toBe(2);
    expect(deps.reset).toHaveBeenCalled();
  });

  describe('editing a linked row', () => {
    async function fail(error, editing = linkedRow()) {
      deps.client.updateTransaction.and.rejectWith(error);

      await controller.submit({ editing, values: VALUES }, { currency: 'BRL', page: 2 });
    }

    [
      ['TRANSFER_COUNTERPART_CLEARED', 'The other side, in Savings, is cleared — undo its statement first.'],
      ['ACCOUNT_ARCHIVED', 'The other side, in Savings, is archived.'],
    ].forEach(([code, message]) => {
      it(`shows the counterpart message of ${code} in the alert and reloads`, async () => {
        await fail(new ApiError(409, 'Refused', code));

        expect(deps.setError).toHaveBeenCalledWith(jasmine.objectContaining({ kind: 'conflict', code, messages: [message] }));
        expect(deps.reload).toHaveBeenCalled();
      });
    });

    it('shows a refused sign flip on the form', async () => {
      await fail(new ApiError(400, 'The amount sign cannot change', 'BAD_REQUEST'));

      expect(deps.update).toHaveBeenCalledWith({
        error: jasmine.objectContaining({ kind: 'validation', messages: ["A transfer's direction cannot be changed."] }),
      });
      expect(deps.reload).not.toHaveBeenCalled();
    });

    it('reloads on a 404', async () => {
      await fail(new ApiError(404, 'Not Found'));

      expect(deps.setError).toHaveBeenCalledWith(jasmine.objectContaining({ kind: 'notFound' }));
      expect(deps.reload).toHaveBeenCalled();
    });

    it('keeps the server message on an unlinked row', async () => {
      await fail(new ApiError(409, 'Archived', 'ACCOUNT_ARCHIVED'), TRANSACTION);

      expect(deps.setError).toHaveBeenCalledWith(jasmine.objectContaining({ messages: ['Archived'] }));
    });
  });

  it('uses the default client', () => {
    const plain = new LedgerFormController({ ...deps, client: undefined });

    expect(plain.client.createTransaction).toEqual(jasmine.any(Function));
  });
});
