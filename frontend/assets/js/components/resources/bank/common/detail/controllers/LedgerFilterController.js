import { ledgerFilterParams } from '../../../../../../client/bank/ledgerFilterParams.js';

export const TEXT_DELAY = 300;

const DEFAULT_TIMERS = {
  set: (callback, delay) => setTimeout(callback, delay),
  clear: (handle) => clearTimeout(handle),
};

/**
 * Tell whether two filter objects ask for the same ledger.
 *
 * @param {{q: string, dateFrom: string, dateTo: string}} first - One filter object.
 * @param {{q: string, dateFrom: string, dateTo: string}} second - The other one.
 * @returns {boolean} `true` when both give the same query parameters.
 */
function sameFilters(first, second) {
  return JSON.stringify(ledgerFilterParams(first)) === JSON.stringify(ledgerFilterParams(second));
}

/**
 * Bring the filter bar's drafts up to date with the filters of the hash.
 *
 * @param {{q: string, dateFrom: string, dateTo: string}} drafts - The values being shown.
 * @param {{q: string, dateFrom: string, dateTo: string}} filters - The new hash filters.
 * @returns {{q: string, dateFrom: string, dateTo: string}} The hash filters, keeping the typed
 *   text when it only differs by surrounding spaces.
 */
export function mergeDrafts(drafts, filters) {
  return { ...filters, q: drafts.q.trim() === filters.q ? drafts.q : filters.q };
}

/**
 * Controller of the ledger filter bar: decides when the drafts are applied.
 *
 * @description Text changes are debounced by {@link TEXT_DELAY} ms; date changes and clearing
 * apply at once, cancelling any pending text (the given filters already carry the latest typed
 * text). Applying the filters already in place does nothing.
 */
export default class LedgerFilterController {
  #current;

  #apply;

  #timers;

  #pending = null;

  /**
   * Create a filter controller.
   *
   * @param {object} options - Controller dependencies.
   * @param {{q: string, dateFrom: string, dateTo: string}} options.filters - The filters in place.
   * @param {Function} options.apply - Receives the new filters.
   * @param {{set: Function, clear: Function}} [options.timers] - Timer override, for testability.
   */
  constructor({ filters, apply, timers = DEFAULT_TIMERS }) {
    this.#current = filters;
    this.#apply = apply;
    this.#timers = timers;
  }

  /**
   * Apply the filters once the typing pauses.
   *
   * @param {{q: string, dateFrom: string, dateTo: string}} filters - The drafts.
   * @returns {void} Nothing.
   */
  changeText(filters) {
    this.dispose();
    this.#pending = this.#timers.set(() => this.applyNow(filters), TEXT_DELAY);
  }

  /**
   * Apply the filters at once (a date change or a clear control).
   *
   * @param {{q: string, dateFrom: string, dateTo: string}} filters - The drafts.
   * @returns {void} Nothing.
   */
  applyNow(filters) {
    this.dispose();

    if (sameFilters(filters, this.#current)) {
      return;
    }

    this.#current = filters;
    this.#apply(filters);
  }

  /**
   * Take the filters of the hash; a change made elsewhere drops the pending text.
   *
   * @param {{q: string, dateFrom: string, dateTo: string}} filters - The hash filters.
   * @returns {void} Nothing.
   */
  sync(filters) {
    if (sameFilters(filters, this.#current)) {
      return;
    }

    this.dispose();
    this.#current = filters;
  }

  /**
   * Cancel the pending text change.
   *
   * @returns {void} Nothing.
   */
  dispose() {
    if (this.#pending !== null) {
      this.#timers.clear(this.#pending);
      this.#pending = null;
    }
  }
}
