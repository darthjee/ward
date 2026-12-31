let installed = false;
let previousDescriptor;

/**
 * Installs a fake as `globalThis.navigator`, remembering the original property.
 *
 * @description `navigator` is a getter-only global on recent Node versions, so it is replaced
 * with `Object.defineProperty`. Pair with `uninstallFakeNavigator()` in an `afterEach`.
 * @param {object|undefined} fake - The fake navigator, or `undefined` to simulate none.
 * @returns {void}
 */
export const installFakeNavigator = (fake) => {
  if (!installed) {
    installed = true;
    previousDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  }
  Object.defineProperty(globalThis, 'navigator', { value: fake, configurable: true, writable: true });
};

/**
 * Restores `globalThis.navigator` to its state before the first `installFakeNavigator()` call.
 *
 * @returns {void}
 */
export const uninstallFakeNavigator = () => {
  if (!installed) {
    return;
  }
  if (previousDescriptor) {
    Object.defineProperty(globalThis, 'navigator', previousDescriptor);
  } else {
    delete globalThis.navigator;
  }
  installed = false;
  previousDescriptor = undefined;
};

/**
 * Builds a fake `LockManager` granting one holder at a time, in request order.
 *
 * @returns {{request: jasmine.Spy}} The fake `navigator.locks`.
 */
export const fakeLocks = () => {
  let queue = Promise.resolve();

  return {
    request: jasmine.createSpy('request').and.callFake((name, task) => {
      const result = queue.then(() => task({ name }));
      queue = result.catch(() => null);
      return result;
    }),
  };
};
