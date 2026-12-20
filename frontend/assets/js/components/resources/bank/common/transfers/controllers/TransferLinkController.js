import BankClient from '../../../../../../client/bank/BankClient.js';
import { classifyError } from '../../bankErrors.js';
import { runLoad } from '../../runLoad.js';
import { linkDisabledReason } from './linkCandidates.js';
import { linkErrorFor } from './transferErrors.js';

/** Message shown when the chosen account (or the linked row) is no longer available. */
export const GONE_MESSAGE = 'This transaction or account is no longer available.';

/**
 * Build the initial link picker state: the account step, nothing chosen.
 *
 * @returns {{step: string, target: (object|null), page: number, ledger: (object|null),
 *   ledgerVersion: number, pending: boolean, error: (object|null)}} The picker state.
 */
export function initialLinkPicker() {
  return {
    step: 'account',
    target: null,
    page: 1,
    ledger: null,
    ledgerVersion: 0,
    pending: false,
    error: null,
  };
}

/**
 * The conflict shown for a `404` (the alert hides a `notFound`).
 *
 * @param {object} classified - The classified `404`.
 * @returns {object} The conflict.
 */
function goneError(classified) {
  return {
    ...classified, kind: 'conflict', message: GONE_MESSAGE, messages: [GONE_MESSAGE],
  };
}

/**
 * Controller of the **Link as transfer** picker: a two-step state machine (choose the account,
 * then the counterpart row on that account's ledger) and the link request.
 *
 * @description Choosing an eligible row links it; on success `onLinked` runs (closes the picker
 * and reloads the account detail). A session-expired failure only resets `pending`; a network /
 * 5xx failure shows the alert with Retry; any other failure shows its link message (see
 * `linkErrorFor`) and reloads the row page (the realistic case: a race lost between listing and
 * linking).
 */
export default class TransferLinkController {
  /**
   * Create the controller.
   *
   * @param {object} options - Controller dependencies.
   * @param {object} options.context - The owner context.
   * @param {object} options.account - The account of the row being linked.
   * @param {object} options.row - The ledger row being linked.
   * @param {Function} options.update - Merges a patch into the picker state (or maps it, when
   *   given a function).
   * @param {Function} options.onLinked - Called once the transfer is linked.
   * @param {typeof BankClient} [options.client] - HTTP client override.
   */
  constructor({
    context, account, row, update, onLinked, client = BankClient,
  }) {
    this.context = context;
    this.account = account;
    this.row = row;
    this.update = update;
    this.onLinked = onLinked;
    this.client = client;
  }

  /**
   * Go to the row step on an account's first ledger page.
   *
   * @param {object} target - The chosen account.
   * @returns {void} Nothing.
   */
  chooseAccount(target) {
    this.update({
      step: 'row', target, page: 1, ledger: null, error: null,
    });
  }

  /**
   * Return to the account step.
   *
   * @returns {void} Nothing.
   */
  back() {
    this.update({
      step: 'account', target: null, page: 1, ledger: null, error: null,
    });
  }

  /**
   * Show another page of the chosen account's ledger.
   *
   * @param {number} page - The 1-based page.
   * @returns {void} Nothing.
   */
  goToPage(page) {
    this.update({ page, ledger: null });
  }

  /**
   * Reload the current ledger page.
   *
   * @returns {void} Nothing.
   */
  reloadLedger() {
    this.update((state) => ({ ledgerVersion: state.ledgerVersion + 1 }));
  }

  /**
   * Load one page of the chosen account's ledger.
   *
   * @param {object} target - The chosen account.
   * @param {number} page - The 1-based page.
   * @param {Function} [isActive] - Liveness check; late answers are dropped once it is false.
   * @returns {Promise<void>} Resolves once the outcome is reported.
   */
  async loadLedger(target, page, isActive = () => true) {
    await runLoad(() => this.client.listTransactions(this.context, target.id, page), {
      onLoaded: (ledger) => this.update({ ledger }),
      onNotFound: () => this.update({
        ...initialLinkPicker(), error: goneError(classifyError(undefined)),
      }),
      onError: (error) => this.update({ error: { ...error, retry: () => this.reloadLedger() } }),
    }, isActive);
  }

  /**
   * Link the picked counterpart row (ignored when it is not eligible).
   *
   * @param {object} candidate - The picked ledger row.
   * @returns {Promise<void>} Resolves once handled.
   */
  async link(candidate) {
    if (linkDisabledReason(candidate, this.row)) {
      return;
    }

    this.update({ pending: true, error: null });

    try {
      const linked = await this.client.linkTransfer(this.context, this.account.id, this.row.id, candidate.id);

      this.update({ pending: false });

      if (linked !== undefined) {
        this.onLinked();
      }
    } catch (error) {
      this.handleError(error, candidate);
    }
  }

  /**
   * Handle a failed link (see the class description).
   *
   * @param {Error} error - The error thrown by the client.
   * @param {object} candidate - The picked ledger row.
   * @returns {void} Nothing.
   */
  handleError(error, candidate) {
    const classified = classifyError(error);

    this.update({ pending: false });

    if (classified.kind === 'sessionExpired') {
      return;
    }

    if (classified.kind === 'transient') {
      this.update({ error: { ...classified, retry: () => this.link(candidate) } });
      return;
    }

    const shown = classified.kind === 'notFound' ? goneError(classified) : linkErrorFor(classified, error);

    this.update({ error: shown });
    this.reloadLedger();
  }
}
