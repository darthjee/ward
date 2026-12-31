import ApiClient from '../../../../../../assets/js/client/api/ApiClient.js';
import AuthSession from '../../../../../../assets/js/client/auth/AuthSession.js';
import LoginModalEvents from '../../../../../../assets/js/client/events/LoginModalEvents.js';
import { installFakeWindow, uninstallFakeWindow } from '../../../../../support/fakeWindow.js';
import { fakeLocks, installFakeNavigator, uninstallFakeNavigator } from '../../../../../support/fakeNavigator.js';
import { fakeBackend } from '../../../../../support/fakeRefreshBackend.js';

describe('ApiClient with concurrent requests on an expired access token', () => {
  let originalFetch;
  let backend;
  let results;

  beforeEach(async () => {
    originalFetch = globalThis.fetch;
    installFakeWindow({ location: { hash: '' } });
    spyOn(LoginModalEvents, 'open');
    AuthSession.set('old-token');
    backend = fakeBackend();
    globalThis.fetch = backend.fetch;

    results = await Promise.allSettled([
      ApiClient.getJson('/first.json'),
      ApiClient.getJson('/second.json'),
    ]);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    AuthSession.clear();
    uninstallFakeWindow();
  });

  it('refreshes the session only once', () => {
    expect(backend.refreshCalls).toBe(1);
  });

  it('resolves both requests', () => {
    expect(results.map((result) => result.status)).toEqual(['fulfilled', 'fulfilled']);
  });

  it('keeps the rotated refresh token', () => {
    expect(AuthSession.get()).toBe('new-token');
  });

  it('does not trigger replay detection on the backend', () => {
    expect(backend.validToken).toBe('new-token');
  });

  it('does not open the login modal', () => {
    expect(LoginModalEvents.open).not.toHaveBeenCalled();
  });
});

describe('ApiClient sharing the session refresh', () => {
  let originalFetch;
  let backend;

  const statuses = (results) => results.map((result) => result.status);

  beforeEach(() => {
    originalFetch = globalThis.fetch;
    installFakeWindow({ location: { hash: '' } });
    spyOn(LoginModalEvents, 'open');
    AuthSession.set('old-token');
    backend = fakeBackend();
    globalThis.fetch = backend.fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    AuthSession.clear();
    uninstallFakeNavigator();
    uninstallFakeWindow();
  });

  it('retries without refreshing a 401 arriving after the token was rotated', async () => {
    const release = backend.hold('/late.json');
    const late = ApiClient.getJson('/late.json');

    await ApiClient.getJson('/first.json');
    release();

    expect(await late).toEqual({ path: '/late.json' });
    expect(backend.refreshCalls).toBe(1);
  });

  it('refreshes only once across two tabs sharing the stored token', async () => {
    const locks = fakeLocks();
    installFakeNavigator({ locks });
    const otherTab = await import('../../../../../../assets/js/client/api/refreshSession.js?tab=other');
    const release = backend.hold('/auth/refresh.json');
    const inOtherTab = otherTab.default('old-token', backend.post);
    const inThisTab = ApiClient.getJson('/first.json');

    await new Promise((resolve) => setTimeout(resolve));
    expect(locks.request).toHaveBeenCalledTimes(2);
    release();

    expect(await inOtherTab).toBe(true);
    expect(await inThisTab).toEqual({ path: '/first.json' });
    expect(backend.refreshCalls).toBe(1);
    expect(AuthSession.get()).toBe('new-token');
    expect(LoginModalEvents.open).not.toHaveBeenCalled();
  });

  it('rejects every waiting request with its own 401 when the shared refresh is rejected', async () => {
    backend.validToken = 'revoked';

    const results = await Promise.allSettled([
      ApiClient.getJson('/first.json'),
      ApiClient.getJson('/second.json'),
    ]);
    const [first, second] = results.map((result) => result.reason);

    expect(statuses(results)).toEqual(['rejected', 'rejected']);
    expect([first.message, second.message]).toEqual(['/first.json', '/second.json']);
    expect([first.sessionExpired, second.sessionExpired]).toEqual([true, true]);
    expect(backend.refreshCalls).toBe(1);
    expect(AuthSession.get()).toBeNull();
    expect(LoginModalEvents.open).toHaveBeenCalledWith('password');
  });

  it('does not restore the session after a logout while the refresh is in flight', async () => {
    const release = backend.hold('/auth/refresh.json');
    const pending = Promise.allSettled([
      ApiClient.getJson('/first.json'),
      ApiClient.getJson('/second.json'),
    ]);

    await new Promise((resolve) => setTimeout(resolve));
    AuthSession.clear();
    release();
    const results = await pending;

    expect(statuses(results)).toEqual(['rejected', 'rejected']);
    expect(results.map((result) => result.reason.sessionExpired)).toEqual([true, true]);
    expect(AuthSession.get()).toBeNull();
    expect(backend.refreshCalls).toBe(1);
  });
});
