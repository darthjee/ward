import LedgerFilterController, {
  mergeDrafts, TEXT_DELAY,
} from '../../../../../../../../../assets/js/components/resources/bank/common/detail/controllers/LedgerFilterController.js';
import { flushMicrotasks } from '../../../../../../../../support/flushMicrotasks.js';

const NONE = { q: '', dateFrom: '', dateTo: '' };

function fakeTimers() {
  const pending = new Map();
  let next = 0;

  return {
    pending,
    set: (callback, delay) => {
      next += 1;
      pending.set(next, { callback, delay });
      return next;
    },
    clear: (handle) => pending.delete(handle),
    run: () => {
      const queued = [...pending.values()];

      pending.clear();
      queued.forEach(({ callback }) => callback());
    },
  };
}

describe('LedgerFilterController', () => {
  let apply;
  let timers;
  let controller;

  beforeEach(() => {
    apply = jasmine.createSpy('apply');
    timers = fakeTimers();
    controller = new LedgerFilterController({ filters: NONE, apply, timers });
  });

  it('debounces text by 300 ms', () => {
    controller.changeText({ ...NONE, q: 'r' });

    expect(TEXT_DELAY).toBe(300);
    expect([...timers.pending.values()][0].delay).toBe(300);
    expect(apply).not.toHaveBeenCalled();
  });

  it('applies only the latest text', () => {
    controller.changeText({ ...NONE, q: 'r' });
    controller.changeText({ ...NONE, q: 're' });
    timers.run();

    expect(apply.calls.allArgs()).toEqual([[{ ...NONE, q: 're' }]]);
  });

  it('applies a date at once, dropping the pending text', () => {
    const filters = { ...NONE, q: 'rent', dateFrom: '2026-01-01' };

    controller.changeText({ ...NONE, q: 'rent' });
    controller.applyNow(filters);
    timers.run();

    expect(apply.calls.allArgs()).toEqual([[filters]]);
  });

  it('cancels the pending text when everything is cleared', () => {
    controller.changeText({ ...NONE, q: 'rent' });
    controller.applyNow(NONE);
    timers.run();

    expect(apply).not.toHaveBeenCalled();
  });

  it('cancels the pending text on dispose', () => {
    controller.changeText({ ...NONE, q: 'rent' });
    controller.dispose();

    expect(timers.pending.size).toBe(0);
  });

  it('does nothing for the filters already in place', () => {
    controller.applyNow({ ...NONE, q: '   ' });
    controller.applyNow({ ...NONE, q: 'a' });
    controller.applyNow({ ...NONE, q: ' a ' });

    expect(apply.calls.count()).toBe(1);
  });

  it('applies a return to the previous value before the hash caught up', () => {
    controller.applyNow({ ...NONE, dateFrom: '2026-01-01' });
    controller.applyNow(NONE);

    expect(apply.calls.count()).toBe(2);
  });

  it('keeps equal and reversed ranges as typed', () => {
    const equal = { ...NONE, dateFrom: '2026-01-01', dateTo: '2026-01-01' };
    const reversed = { ...NONE, dateFrom: '2026-02-01', dateTo: '2026-01-01' };

    controller.applyNow(equal);
    controller.applyNow(reversed);

    expect(apply.calls.allArgs()).toEqual([[equal], [reversed]]);
  });

  it('drops the pending text on a change made elsewhere', () => {
    controller.changeText({ ...NONE, q: 'rent' });
    controller.sync({ ...NONE, q: 'gas' });

    expect(timers.pending.size).toBe(0);
  });

  it('keeps the pending text when the hash echoes the applied filters', () => {
    controller.applyNow({ ...NONE, q: 'rent ' });
    controller.changeText({ ...NONE, q: 'rent a' });
    controller.sync({ ...NONE, q: 'rent' });

    expect(timers.pending.size).toBe(1);
  });

  it('uses the real timers by default', async () => {
    const real = new LedgerFilterController({ filters: NONE, apply });

    real.changeText({ ...NONE, q: 'a' });
    real.dispose();
    await flushMicrotasks();

    expect(apply).not.toHaveBeenCalled();
  });

  describe('mergeDrafts', () => {
    it('keeps text differing only by surrounding spaces', () => {
      expect(mergeDrafts({ ...NONE, q: 'rent ' }, { ...NONE, q: 'rent', dateTo: '2026-01-01' }))
        .toEqual({ q: 'rent ', dateFrom: '', dateTo: '2026-01-01' });
    });

    it('takes the hash values otherwise', () => {
      expect(mergeDrafts({ q: 'rent', dateFrom: '2026-01-01', dateTo: '' }, NONE)).toEqual(NONE);
    });
  });
});
