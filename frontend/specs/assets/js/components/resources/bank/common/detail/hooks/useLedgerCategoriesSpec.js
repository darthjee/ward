import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import useLedgerCategories, {
  buildLedgerCategoriesLoadEffect,
} from '../../../../../../../../../assets/js/components/resources/bank/common/detail/hooks/useLedgerCategories.js';
import ApiError from '../../../../../../../../../assets/js/client/api/ApiError.js';

const CONTEXT = { kind: 'organization', orgId: 5 };

describe('useLedgerCategories', () => {
  let client;
  let onLoaded;

  beforeEach(() => {
    client = jasmine.createSpyObj('client', ['listCategories']);
    onLoaded = jasmine.createSpy('onLoaded');
  });

  async function run() {
    buildLedgerCategoriesLoadEffect(CONTEXT, onLoaded, client)();
    await new Promise((resolve) => { setTimeout(resolve, 0); });
  }

  it('starts unavailable, with a reload function', () => {
    let result;
    const Probe = () => {
      result = useLedgerCategories(CONTEXT, 1, 0);
      return null;
    };

    renderToStaticMarkup(React.createElement(Probe));

    expect(result.categories).toBeNull();
    expect(() => result.reload()).not.toThrow();
  });

  it('loads every category, archived included', async () => {
    client.listCategories.and.resolveTo([{ id: 1 }]);

    await run();

    expect(client.listCategories).toHaveBeenCalledWith(CONTEXT, { archived: true });
    expect(onLoaded).toHaveBeenCalledWith([{ id: 1 }]);
  });

  [['a server error', new ApiError(500, 'Boom')], ['a 404', new ApiError(404, 'Not Found')]].forEach(([label, error]) => {
    it(`stays silent on ${label}`, async () => {
      client.listCategories.and.rejectWith(error);

      await run();

      expect(onLoaded).not.toHaveBeenCalled();
    });
  });

  it('keeps the last list on an empty (expired session) answer', async () => {
    client.listCategories.and.resolveTo(undefined);

    await run();

    expect(onLoaded).not.toHaveBeenCalled();
  });
});
