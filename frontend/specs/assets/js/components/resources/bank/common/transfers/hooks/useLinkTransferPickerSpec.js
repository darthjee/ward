import React from 'react';
import useLinkTransferPicker, {
  buildLedgerEffect, buildLinkPickerHandlers, mergePatch, pickerError,
} from '../../../../../../../../../assets/js/components/resources/bank/common/transfers/hooks/useLinkTransferPicker.js';
import { initialLinkPicker } from '../../../../../../../../../assets/js/components/resources/bank/common/transfers/controllers/TransferLinkController.js';
import { renderedOutput } from '../../../../../../../../support/renderedOutput.js';
import { installFakeWindow, uninstallFakeWindow } from '../../../../../../../../support/fakeWindow.js';

const ACCOUNT = { id: 3, currency: 'BRL' };
const ROW = { id: 7, amount: '-100.00' };

describe('useLinkTransferPicker', () => {
  afterEach(() => {
    uninstallFakeWindow();
  });

  it('starts on the account step, with the accounts not loaded', () => {
    installFakeWindow({ location: { hash: '#/bank/accounts/3' } });
    let result;

    function Probe() {
      result = useLinkTransferPicker({
        context: { kind: 'personal' }, account: ACCOUNT, row: ROW, onClose: () => undefined, onLinked: () => undefined,
      });
      return null;
    }

    renderedOutput(React.createElement(Probe));

    expect(result.state).toEqual({
      ...initialLinkPicker(),
      accounts: { groups: null, loading: false, error: null },
      account: ACCOUNT,
      row: ROW,
      selfHref: '#/bank/accounts/3',
    });
    expect(Object.keys(result.handlers)).toEqual([
      'onChooseAccount', 'onBack', 'onNavigate', 'onPick', 'onRetry', 'onDismiss', 'onClose',
    ]);
  });

  describe('mergePatch', () => {
    it('merges an object patch', () => {
      expect(mergePatch({ a: 1, b: 2 }, { b: 3 })).toEqual({ a: 1, b: 3 });
    });

    it('merges a patch computed from the state', () => {
      expect(mergePatch({ a: 1, b: 2 }, (state) => ({ b: state.b + 1 }))).toEqual({ a: 1, b: 3 });
    });
  });

  describe('pickerError', () => {
    it('prefers the picker error', () => {
      expect(pickerError({ error: 'picker' }, { error: 'accounts' })).toBe('picker');
    });

    it('falls back to the account list error', () => {
      expect(pickerError({ error: null }, { error: 'accounts' })).toBe('accounts');
    });

    it('is null without errors', () => {
      expect(pickerError({ error: null }, { error: null })).toBeNull();
    });
  });

  describe('buildLedgerEffect', () => {
    let controller;

    beforeEach(() => {
      controller = { loadLedger: jasmine.createSpy('loadLedger').and.resolveTo() };
    });

    it('does nothing without a chosen account', () => {
      expect(buildLedgerEffect(controller, { target: null, page: 1 })()).toBeUndefined();
      expect(controller.loadLedger).not.toHaveBeenCalled();
    });

    it('loads the page and drops its late answer on cleanup', () => {
      const cleanup = buildLedgerEffect(controller, { target: { id: 4 }, page: 2 })();
      const [target, page, isActive] = controller.loadLedger.calls.mostRecent().args;

      expect([target, page, isActive()]).toEqual([{ id: 4 }, 2, true]);
      cleanup();
      expect(isActive()).toBeFalse();
    });
  });

  describe('buildLinkPickerHandlers', () => {
    let deps;

    beforeEach(() => {
      deps = {
        state: initialLinkPicker(),
        update: jasmine.createSpy('update'),
        controller: jasmine.createSpyObj('controller', ['chooseAccount', 'back', 'goToPage', 'link']),
        accounts: { state: { groups: null, loading: false, error: null }, dismiss: jasmine.createSpy('dismiss') },
        onClose: jasmine.createSpy('onClose'),
      };
    });

    function handlers(attrs = {}) {
      return buildLinkPickerHandlers({ ...deps, state: { ...deps.state, ...attrs } });
    }

    it('chooses an account', () => {
      handlers().onChooseAccount({ id: 4 });

      expect(deps.controller.chooseAccount).toHaveBeenCalledWith({ id: 4 });
    });

    it('goes back', () => {
      handlers().onBack();

      expect(deps.controller.back).toHaveBeenCalled();
    });

    it('changes the page in state, not in the hash', () => {
      const event = { preventDefault: jasmine.createSpy('preventDefault') };

      handlers().onNavigate(2, event);

      expect(event.preventDefault).toHaveBeenCalled();
      expect(deps.controller.goToPage).toHaveBeenCalledWith(2);
    });

    it('tolerates a navigation without an event', () => {
      handlers().onNavigate(3);

      expect(deps.controller.goToPage).toHaveBeenCalledWith(3);
    });

    it('links a picked row', () => {
      handlers().onPick({ id: 8 });

      expect(deps.controller.link).toHaveBeenCalledWith({ id: 8 });
    });

    it('ignores a pick while pending', () => {
      handlers({ pending: true }).onPick({ id: 8 });

      expect(deps.controller.link).not.toHaveBeenCalled();
    });

    it('retries the shown error', () => {
      const retry = jasmine.createSpy('retry');

      handlers({ error: { retry } }).onRetry();

      expect(retry).toHaveBeenCalled();
    });

    it('retries the account list load', () => {
      const retry = jasmine.createSpy('retry');

      deps.accounts.state = { ...deps.accounts.state, error: { retry } };
      handlers().onRetry();

      expect(retry).toHaveBeenCalled();
    });

    it('tolerates a retry without error', () => {
      expect(() => handlers().onRetry()).not.toThrow();
    });

    it('dismisses both errors', () => {
      handlers().onDismiss();

      expect(deps.update).toHaveBeenCalledWith({ error: null });
      expect(deps.accounts.dismiss).toHaveBeenCalled();
    });

    it('closes', () => {
      handlers().onClose();

      expect(deps.onClose).toHaveBeenCalled();
    });

    it('does not close while pending', () => {
      handlers({ pending: true }).onClose();

      expect(deps.onClose).not.toHaveBeenCalled();
    });
  });
});
