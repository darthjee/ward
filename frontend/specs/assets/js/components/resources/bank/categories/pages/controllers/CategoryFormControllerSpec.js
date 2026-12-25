import CategoryFormController from '../../../../../../../../../assets/js/components/resources/bank/categories/pages/controllers/CategoryFormController.js';
import ApiError from '../../../../../../../../../assets/js/client/api/ApiError.js';
import sessionExpiredError from '../../../../../../../../support/sessionExpiredError.js';

const ORG = { kind: 'organization', orgId: 5 };
const LIST = '#/orgs/5/bank/categories';
const CATEGORY = { id: 7, name: 'Food', kind: 'expense' };

describe('CategoryFormController', () => {
  let deps;
  let controller;

  beforeEach(() => {
    deps = {
      context: ORG,
      ...jasmine.createSpyObj('deps', [
        'setFieldErrors', 'setSubmitError', 'setPending', 'onNotFound', 'navigate',
      ]),
      client: jasmine.createSpyObj('client', ['createCategory', 'updateCategory']),
    };
    controller = new CategoryFormController(deps);
  });

  it('creates and goes to the list', async () => {
    await controller.create({ name: ' Food ', kind: 'expense' });

    expect(deps.client.createCategory).toHaveBeenCalledWith(ORG, { name: 'Food', kind: 'expense' });
    expect(deps.navigate).toHaveBeenCalledWith(LIST);
  });

  it('does not send an invalid form', async () => {
    await controller.create({ name: '', kind: '' });
    await controller.update(CATEGORY, { name: '', kind: 'expense' });

    expect(deps.client.createCategory).not.toHaveBeenCalled();
    expect(deps.client.updateCategory).not.toHaveBeenCalled();
    expect(deps.navigate).not.toHaveBeenCalled();
  });

  it('sends only the changed fields', async () => {
    await controller.update(CATEGORY, { name: 'Food', kind: 'income' });

    expect(deps.client.updateCategory).toHaveBeenCalledWith(ORG, 7, { kind: 'income' });
    expect(deps.navigate).toHaveBeenCalledWith(LIST);
  });

  it('goes back without a request when nothing changed', async () => {
    await controller.update(CATEGORY, { name: 'Food ', kind: 'expense' });

    expect(deps.client.updateCategory).not.toHaveBeenCalled();
    expect(deps.navigate).toHaveBeenCalledWith(LIST);
  });

  it('puts a taken name on the name field, on create and edit', async () => {
    const error = new ApiError(409, 'Name taken', 'CATEGORY_NAME_TAKEN');

    deps.client.createCategory.and.rejectWith(error);
    deps.client.updateCategory.and.rejectWith(error);
    await controller.create({ name: 'Food', kind: 'expense' });
    await controller.update(CATEGORY, { name: 'Rent', kind: 'expense' });

    expect(deps.setFieldErrors.calls.mostRecent().args).toEqual([{ name: 'Name taken' }]);
    expect(deps.setFieldErrors).toHaveBeenCalledTimes(4);
    expect(deps.navigate).not.toHaveBeenCalled();
    expect(deps.setPending).toHaveBeenCalledWith(false);
  });

  it('reports Not-found on a 404', async () => {
    deps.client.updateCategory.and.rejectWith(new ApiError(404, 'Not found'));
    await controller.update(CATEGORY, { name: 'Rent', kind: 'expense' });

    expect(deps.onNotFound).toHaveBeenCalled();
  });

  it('shows other failures in the form alert', async () => {
    deps.client.createCategory.and.rejectWith(new ApiError(403, 'Forbidden'));
    await controller.create({ name: 'Food', kind: 'expense' });

    expect(deps.setSubmitError).toHaveBeenCalledWith(jasmine.objectContaining({ kind: 'forbidden' }));
  });

  it('shows nothing on an expired session', async () => {
    deps.client.createCategory.and.rejectWith(sessionExpiredError());
    await controller.create({ name: 'Food', kind: 'expense' });

    expect(deps.setSubmitError.calls.allArgs()).toEqual([[null]]);
    expect(deps.setPending.calls.allArgs()).toEqual([[true], [false]]);
  });
});
