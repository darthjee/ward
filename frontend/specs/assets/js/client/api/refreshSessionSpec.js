import refreshSession from '../../../../../assets/js/client/api/refreshSession.js';
import AuthSession from '../../../../../assets/js/client/auth/AuthSession.js';
import { fakeLocks, installFakeNavigator, uninstallFakeNavigator } from '../../../../support/fakeNavigator.js';

const SUCCESS = { response: { ok: true }, data: { refreshToken: 'new-token' } };
const FAILURE = { response: { ok: false }, data: {} };

function postResolving(result, meanwhile) {
  return jasmine.createSpy('post').and.callFake(async () => {
    meanwhile?.();
    return result;
  });
}

describe('refreshSession', () => {
  beforeEach(() => {
    installFakeNavigator({});
    AuthSession.set('old-token');
  });

  afterEach(() => {
    AuthSession.clear();
    uninstallFakeNavigator();
  });

  it('presents the stored token, stores the new one and allows a retry', async () => {
    const post = postResolving(SUCCESS);

    expect(await refreshSession('old-token', post)).toBe(true);
    expect(post).toHaveBeenCalledOnceWith('old-token');
    expect(AuthSession.get()).toBe('new-token');
  });

  it('shares one refresh among concurrent callers', async () => {
    const post = postResolving(SUCCESS);

    const results = await Promise.all([refreshSession('old-token', post), refreshSession('old-token', post)]);

    expect(results).toEqual([true, true]);
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('can refresh again once a successful refresh settled', async () => {
    const post = postResolving(SUCCESS);

    await refreshSession('old-token', post);
    await refreshSession('new-token', post);

    expect(post).toHaveBeenCalledTimes(2);
  });

  it('reports an expired session on a failed response, then can refresh again', async () => {
    const post = postResolving(FAILURE);

    expect(await refreshSession('old-token', post)).toBe(false);
    expect(await refreshSession('old-token', post)).toBe(false);
    expect(post).toHaveBeenCalledTimes(2);
    expect(AuthSession.get()).toBe('old-token');
  });

  it('rejects every waiter on a network error, keeping the session, then can refresh again', async () => {
    const failing = jasmine.createSpy('post').and.callFake(() => Promise.reject(new TypeError('offline')));

    const results = await Promise.allSettled([
      refreshSession('old-token', failing), refreshSession('old-token', failing),
    ]);

    expect(results.map((result) => result.reason?.message)).toEqual(['offline', 'offline']);
    expect(AuthSession.get()).toBe('old-token');
    expect(await refreshSession('old-token', postResolving(SUCCESS))).toBe(true);
  });

  it('reports an expired session without refreshing when no token is stored', async () => {
    const post = postResolving(SUCCESS);
    AuthSession.clear();

    expect(await refreshSession('old-token', post)).toBe(false);
    expect(post).not.toHaveBeenCalled();
  });

  it('allows a retry without refreshing when the stored token already changed', async () => {
    const post = postResolving(SUCCESS);
    AuthSession.set('other-token');

    expect(await refreshSession('old-token', post)).toBe(true);
    expect(post).not.toHaveBeenCalled();
  });

  [['a successful', SUCCESS], ['a failed', FAILURE]].forEach(([label, result]) => {
    it(`keeps a token stored during ${label} refresh and allows a retry`, async () => {
      const post = postResolving(result, () => AuthSession.set('login-token'));

      expect(await refreshSession('old-token', post)).toBe(true);
      expect(AuthSession.get()).toBe('login-token');
    });

    it(`reports an expired session after a logout during ${label} refresh`, async () => {
      const post = postResolving(result, () => AuthSession.clear());

      expect(await refreshSession('old-token', post)).toBe(false);
      expect(AuthSession.get()).toBeNull();
    });
  });

  it('re-reads the token once it holds the lock', async () => {
    const locks = fakeLocks();
    const post = postResolving(SUCCESS);
    installFakeNavigator({ locks });
    locks.request('ward_refresh_token', async () => AuthSession.set('other-tab-token'));

    expect(await refreshSession('old-token', post)).toBe(true);
    expect(post).not.toHaveBeenCalled();
    expect(AuthSession.get()).toBe('other-tab-token');
  });
});
