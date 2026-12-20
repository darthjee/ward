import ApiClient from '../../../../../../assets/js/client/api/ApiClient.js';
import PermissionEvents from '../../../../../../assets/js/client/events/PermissionEvents.js';
import { fetchSequence } from '../../../../../support/fetchSequence.js';

describe('ApiClient error extras', () => {
  let originalFetch;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
    spyOn(PermissionEvents, 'emitForbidden');
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('carries the reason and side extras onto the ApiError', async () => {
    globalThis.fetch = fetchSequence([{
      ok: false, status: 409,
      json: { error: { code: 'TRANSACTION_NOT_LINKABLE', message: 'no', reason: 'payment_generated', side: 'self' } },
    }]);

    await expectAsync(ApiClient.postJson('/bank/x.json', {}))
      .toBeRejectedWith(jasmine.objectContaining(
        { status: 409, code: 'TRANSACTION_NOT_LINKABLE', reason: 'payment_generated', side: 'self' },
      ));
  });

  it('leaves reason and side undefined when the error carries none', async () => {
    globalThis.fetch = fetchSequence([{
      ok: false, status: 409, json: { error: { code: 'CONCURRENT_UPDATE', message: 'retry' } },
    }]);

    await expectAsync(ApiClient.deleteJson('/bank/x.json'))
      .toBeRejectedWith(jasmine.objectContaining({ code: 'CONCURRENT_UPDATE', reason: undefined, side: undefined }));
  });
});
