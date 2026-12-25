import CategoryActionsController, {
  buildCategoryActionHandlers,
} from '../../../../../../../../../assets/js/components/resources/bank/categories/pages/controllers/CategoryActionsController.js';
import ApiError from '../../../../../../../../../assets/js/client/api/ApiError.js';
import { sessionExpiredError } from '../../../../../../../../support/sessionExpiredError.js';

const ORG = { kind: 'organization', orgId: 5 };
const CATEGORY = { id: 7 };

describe('CategoryActionsController', () => {
  let deps;
  let controller;

  beforeEach(() => {
    deps = {
      context: ORG,
      ...jasmine.createSpyObj('deps', ['setPending', 'setError', 'setConfirm', 'reload']),
      client: jasmine.createSpyObj('client', ['archiveCategory', 'unarchiveCategory', 'deleteCategory']),
    };
    controller = new CategoryActionsController(deps);
  });

  [
    ['archive', 'archiveCategory'],
    ['unarchive', 'unarchiveCategory'],
    ['delete', 'deleteCategory'],
  ].forEach(([action, method]) => {
    it(`${action}s the category, then reloads`, async () => {
      await controller[action](CATEGORY);

      expect(deps.client[method]).toHaveBeenCalledWith(ORG, 7);
      expect(deps.setPending.calls.allArgs()).toEqual([[true], [false]]);
      expect(deps.setConfirm).toHaveBeenCalledWith(null);
      expect(deps.reload).toHaveBeenCalled();
    });
  });

  [
    ['delete', 'deleteCategory', 'CATEGORY_HAS_TRANSACTIONS'],
    ['unarchive', 'unarchiveCategory', 'CATEGORY_NAME_TAKEN'],
  ].forEach(([action, method, code]) => {
    it(`shows the server message of a 409 ${code}`, async () => {
      deps.client[method].and.rejectWith(new ApiError(409, 'Server says no', code));
      await controller[action](CATEGORY);

      expect(deps.setError).toHaveBeenCalledWith(jasmine.objectContaining({
        kind: 'conflict', code, messages: ['Server says no'],
      }));
      expect(deps.setPending).toHaveBeenCalledWith(false);
    });
  });

  it('reloads on a 404 without an alert', async () => {
    deps.client.archiveCategory.and.rejectWith(new ApiError(404, 'Not found'));
    await controller.archive(CATEGORY);

    expect(deps.reload).toHaveBeenCalled();
    expect(deps.setError.calls.allArgs()).toEqual([[null]]);
  });

  it('shows the permission message on a 403', async () => {
    deps.client.deleteCategory.and.rejectWith(new ApiError(403, 'Forbidden'));
    await controller.delete(CATEGORY);

    expect(deps.setError).toHaveBeenCalledWith(jasmine.objectContaining({ kind: 'forbidden' }));
  });

  it('offers a Retry that repeats the action on a transient failure', async () => {
    deps.client.archiveCategory.and.rejectWith(new ApiError(500, 'Boom'));
    await controller.archive(CATEGORY);

    deps.client.archiveCategory.and.resolveTo({});
    await deps.setError.calls.mostRecent().args[0].retry();

    expect(deps.client.archiveCategory).toHaveBeenCalledTimes(2);
    expect(deps.reload).toHaveBeenCalled();
  });

  it('shows nothing on an expired session', async () => {
    deps.client.archiveCategory.and.rejectWith(sessionExpiredError());
    await controller.archive(CATEGORY);

    expect(deps.setError.calls.allArgs()).toEqual([[null]]);
    expect(deps.reload).not.toHaveBeenCalled();
    expect(deps.setPending).toHaveBeenCalledWith(false);
  });

  describe('buildCategoryActionHandlers', () => {
    it('wires each handler to the controller', () => {
      const retry = jasmine.createSpy('retry');
      const handlers = buildCategoryActionHandlers(controller, { confirm: CATEGORY, actionError: { retry } });

      spyOn(controller, 'archive');
      spyOn(controller, 'unarchive');
      spyOn(controller, 'delete');
      handlers.onArchive(CATEGORY);
      handlers.onUnarchive(CATEGORY);
      handlers.onDelete(CATEGORY);
      handlers.onConfirmDelete();
      handlers.onCancelDelete();
      handlers.onRetryAction();
      handlers.onDismissAction();

      expect(controller.archive).toHaveBeenCalledWith(CATEGORY);
      expect(controller.unarchive).toHaveBeenCalledWith(CATEGORY);
      expect(controller.delete).toHaveBeenCalledWith(CATEGORY);
      expect(deps.setConfirm.calls.allArgs()).toEqual([[CATEGORY], [null]]);
      expect(retry).toHaveBeenCalled();
      expect(deps.setError).toHaveBeenCalledWith(null);
    });
  });
});
