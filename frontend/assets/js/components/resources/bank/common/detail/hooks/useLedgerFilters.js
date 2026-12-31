import { useEffect, useRef, useState } from 'react';
import LedgerFilterController, { mergeDrafts } from '../controllers/LedgerFilterController.js';

const EMPTY = { q: '', dateFrom: '', dateTo: '' };

/**
 * Keep the drafts of the ledger filter bar and apply them through a
 * {@link LedgerFilterController}.
 *
 * @description The drafts are local, so a date input is never reverted while the hash catches
 * up; they follow the hash filters when those change (Back / Forward, links). Pending text is
 * dropped on unmount.
 * @param {{q: string, dateFrom: string, dateTo: string}} filters - The filters of the hash.
 * @param {Function} onChange - Receives the new filters.
 * @returns {{drafts: {q: string, dateFrom: string, dateTo: string}, changeText: Function,
 *   changeDate: Function, clear: Function, clearAll: Function}} The shown values and the
 *   actions: `changeText(value)`, `changeDate(name, value)`, `clear(name)` and `clearAll()`.
 */
export default function useLedgerFilters(filters, onChange) {
  const { q, dateFrom, dateTo } = filters;
  const [view, setView] = useState(() => ({ synced: filters, drafts: filters }));
  const onChangeRef = useRef(onChange);
  const [controller] = useState(() => new LedgerFilterController({
    filters,
    apply: (next) => onChangeRef.current(next),
  }));

  if (view.synced.q !== q || view.synced.dateFrom !== dateFrom || view.synced.dateTo !== dateTo) {
    setView({ synced: filters, drafts: mergeDrafts(view.drafts, filters) });
  }

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);
  useEffect(() => controller.sync({ q, dateFrom, dateTo }), [controller, q, dateFrom, dateTo]);
  useEffect(() => () => controller.dispose(), [controller]);

  const update = (next, send) => {
    setView((current) => ({ ...current, drafts: next }));
    send(next);
  };
  const applyNow = (next) => controller.applyNow(next);

  return {
    drafts: view.drafts,
    changeText: (value) => update(
      { ...view.drafts, q: value },
      (next) => controller.changeText(next),
    ),
    changeDate: (name, value) => update({ ...view.drafts, [name]: value }, applyNow),
    clear: (name) => update({ ...view.drafts, [name]: '' }, applyNow),
    clearAll: () => update(EMPTY, applyNow),
  };
}
