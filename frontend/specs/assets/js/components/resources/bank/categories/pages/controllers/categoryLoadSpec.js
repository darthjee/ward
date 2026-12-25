import { buildCategoryListLoadEffect } from '../../../../../../../../../assets/js/components/resources/bank/categories/pages/controllers/categoryLoad.js';
import ApiError from '../../../../../../../../../assets/js/client/api/ApiError.js';
import { flushMicrotasks } from '../../../../../../../../support/flushMicrotasks.js';

const ORG = { kind: 'organization', orgId: 5 };

describe('buildCategoryListLoadEffect', () => {
  let client;
  let callbacks;

  beforeEach(() => {
    client = jasmine.createSpyObj('client', ['listCategories']);
    callbacks = jasmine.createSpyObj('callbacks', ['onLoaded', 'onNotFound', 'onError']);
    client.listCategories.and.resolveTo([{ id: 1 }]);
  });

  async function run() {
    const cleanup = buildCategoryListLoadEffect(ORG, true, callbacks, client)();

    await flushMicrotasks();

    return cleanup;
  }

  it('reports the loaded categories', async () => {
    await run();

    expect(client.listCategories).toHaveBeenCalledWith(ORG, { archived: true });
    expect(callbacks.onLoaded).toHaveBeenCalledWith([{ id: 1 }]);
  });

  it('reports Not-found on a 404', async () => {
    client.listCategories.and.rejectWith(new ApiError(404, 'Not found'));
    await run();

    expect(callbacks.onNotFound).toHaveBeenCalled();
    expect(callbacks.onError).not.toHaveBeenCalled();
  });

  it('reports other failures classified', async () => {
    client.listCategories.and.rejectWith(new ApiError(500, 'Boom'));
    await run();

    expect(callbacks.onError).toHaveBeenCalledWith(jasmine.objectContaining({ kind: 'transient' }));
  });

  it('drops a late answer after cleanup', async () => {
    buildCategoryListLoadEffect(ORG, false, callbacks, client)()();
    await flushMicrotasks();

    expect(callbacks.onLoaded).not.toHaveBeenCalled();
  });
});
