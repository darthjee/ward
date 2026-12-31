const LOCK_NAME = 'ward_refresh_token';

/**
 * Cross-tab mutual exclusion for the session refresh, based on the Web Locks API.
 */
const RefreshLock = {
  /**
   * Run a task while holding the refresh lock, shared by every tab of the same origin.
   *
   * @description Where `navigator.locks` is unavailable, the task runs without a lock.
   * @param {Function} task - Asynchronous task to run.
   * @returns {Promise<*>} The task's result; rejects with the task's error.
   */
  run(task) {
    if (typeof navigator !== 'undefined' && navigator.locks) {
      return navigator.locks.request(LOCK_NAME, task);
    }

    return task();
  },
};

export default RefreshLock;
