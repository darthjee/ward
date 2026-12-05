import React from 'react';
import useTransferForm, {
  alertError, buildTransferHandlers, submitDisabled,
} from '../../../../../../../../../assets/js/components/resources/bank/common/transfers/hooks/useTransferForm.js';
import { initialTransferForm } from '../../../../../../../../../assets/js/components/resources/bank/common/transfers/controllers/TransferFormController.js';
import { renderedOutput } from '../../../../../../../../support/renderedOutput.js';

const LOADED = { groups: [{ type: 'regular', label: 'Accounts', accounts: [] }], loading: false, error: null };

describe('useTransferForm', () => {
  it('starts closed, with the destinations not loaded', () => {
    let result;

    function Probe() {
      result = useTransferForm({ context: { kind: 'personal' }, account: { id: 3, currency: 'BRL' }, reload: () => undefined });
      return null;
    }

    renderedOutput(React.createElement(Probe));

    expect(result.state.open).toBeFalse();
    expect(result.destinations.groups).toBeNull();
    expect(result.handlers.onTransferToggle).toEqual(jasmine.any(Function));
    expect(() => result.handlers.onTransferCancel()).not.toThrow();
  });

  describe('buildTransferHandlers', () => {
    let update;
    let controller;
    let destinations;

    beforeEach(() => {
      update = jasmine.createSpy('update');
      controller = { submit: jasmine.createSpy('submit') };
      destinations = {
        state: { groups: null, loading: false, error: null },
        load: jasmine.createSpy('load'),
        dismiss: jasmine.createSpy('dismiss'),
      };
    });

    function handlers(attrs = {}) {
      return buildTransferHandlers({
        state: { ...initialTransferForm('2026-03-15'), ...attrs }, update, controller, destinations,
      });
    }

    it('opens the form and loads the destinations, on each opening', () => {
      handlers().onTransferToggle();
      handlers().onTransferToggle();

      expect(update).toHaveBeenCalledWith({ open: true });
      expect(destinations.load).toHaveBeenCalledTimes(2);
    });

    it('closes and resets the open form without loading', () => {
      handlers({ open: true }).onTransferToggle();

      expect(update).toHaveBeenCalledWith(initialTransferForm());
      expect(destinations.load).not.toHaveBeenCalled();
    });

    it('resets on cancel', () => {
      handlers({ open: true }).onTransferCancel();

      expect(update).toHaveBeenCalledWith(initialTransferForm());
    });

    it('sets the changed value and clears only its error', () => {
      const form = handlers({ errors: { amount: 'bad', date: 'bad' } });

      form.onTransferChange({ target: { name: 'amount', value: '5' } });
      const [patch] = update.calls.mostRecent().args;

      expect(patch.values.amount).toBe('5');
      expect(patch.errors).toEqual({ date: 'bad' });
    });

    it('submits the values through the controller', () => {
      const event = { preventDefault: jasmine.createSpy('preventDefault') };

      handlers().onTransferSubmit(event);

      expect(event.preventDefault).toHaveBeenCalled();
      expect(controller.submit).toHaveBeenCalledWith(initialTransferForm('2026-03-15').values);
    });

    it('does not submit while pending', () => {
      handlers({ pending: true }).onTransferSubmit({ preventDefault: () => undefined });

      expect(controller.submit).not.toHaveBeenCalled();
    });

    it('retries the submit error when it is shown', () => {
      const submitRetry = jasmine.createSpy('submitRetry');
      destinations.state.error = { retry: jasmine.createSpy('loadRetry') };

      handlers({ error: { retry: submitRetry } }).onTransferRetry();

      expect(submitRetry).toHaveBeenCalled();
      expect(destinations.state.error.retry).not.toHaveBeenCalled();
    });

    it('retries the load error when there is no submit error', () => {
      destinations.state.error = { retry: jasmine.createSpy('loadRetry') };

      handlers().onTransferRetry();

      expect(destinations.state.error.retry).toHaveBeenCalled();
    });

    [
      ['a submit error', { error: { message: 'x' } }],
      ['a load error only', {}],
    ].forEach(([label, attrs]) => {
      it(`dismisses both errors with ${label}`, () => {
        handlers(attrs).onTransferDismiss();

        expect(update).toHaveBeenCalledWith({ error: null });
        expect(destinations.dismiss).toHaveBeenCalled();
      });
    });
  });

  describe('alertError', () => {
    const submit = { message: 'submit' };
    const load = { message: 'load' };

    it('prefers the submit error', () => {
      expect(alertError({ error: submit }, { error: load })).toBe(submit);
    });

    it('falls back to the load error', () => {
      expect(alertError({ error: null }, { error: load })).toBe(load);
    });

    it('is null without errors', () => {
      expect(alertError({ error: null }, { error: null })).toBeNull();
    });
  });

  describe('submitDisabled', () => {
    [
      ['pending', { pending: true }, LOADED],
      ['loading', { pending: false }, { ...LOADED, loading: true }],
      ['not loaded', { pending: false }, { ...LOADED, groups: null }],
      ['without destinations', { pending: false }, { ...LOADED, groups: [] }],
    ].forEach(([label, state, destinations]) => {
      it(`is true when ${label}`, () => {
        expect(submitDisabled(state, destinations)).toBeTrue();
      });
    });

    it('is false with destinations and nothing pending', () => {
      expect(submitDisabled({ pending: false }, LOADED)).toBeFalse();
    });
  });
});
