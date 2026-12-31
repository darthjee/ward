import RefreshLock from '../../../../../assets/js/client/api/RefreshLock.js';
import { fakeLocks, installFakeNavigator, uninstallFakeNavigator } from '../../../../support/fakeNavigator.js';

describe('RefreshLock', () => {
  afterEach(() => {
    uninstallFakeNavigator();
  });

  describe('.run', () => {
    it('runs the task under the named Web Lock', async () => {
      const locks = fakeLocks();
      installFakeNavigator({ locks });

      const result = await RefreshLock.run(() => Promise.resolve('done'));

      expect(result).toBe('done');
      expect(locks.request).toHaveBeenCalledOnceWith('ward_refresh_token', jasmine.any(Function));
    });

    it('rejects with the error of a task run under the lock', async () => {
      installFakeNavigator({ locks: fakeLocks() });

      await expectAsync(RefreshLock.run(() => Promise.reject(new Error('boom')))).toBeRejectedWithError('boom');
    });

    it('runs the task without a lock when navigator.locks is unavailable', async () => {
      installFakeNavigator({});

      expect(await RefreshLock.run(() => Promise.resolve('done'))).toBe('done');
    });

    it('runs the task without a lock when navigator is unavailable', async () => {
      installFakeNavigator(undefined);

      expect(await RefreshLock.run(() => Promise.resolve('done'))).toBe('done');
    });
  });
});
