import Button from 'react-bootstrap/cjs/Button.js';
import useLedgerFilters from './hooks/useLedgerFilters.js';
import { hasActiveFilters } from '../pageQuery.js';

const NO_FILTERS = { q: '', dateFrom: '', dateTo: '' };

/**
 * One labelled filter input, with its clear control while it has a value.
 *
 * @param {{id: string, label: string, clearLabel: string, value: string, inputProps: object,
 *   onChange: Function, onClear: Function}} props - The field.
 * @returns {React.ReactElement} The field.
 */
function FilterField({
  id, label, clearLabel, value, inputProps, onChange, onClear,
}) {
  return (
    <div className="col-md">
      <label className="form-label small mb-0" htmlFor={id}>{label}</label>
      <div className="input-group input-group-sm">
        <input
          id={id}
          className="form-control"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          {...inputProps}
        />
        <ClearButton value={value} label={clearLabel} onClick={onClear} />
      </div>
    </div>
  );
}

/**
 * The clear control of one filter, rendered only while it has a value.
 *
 * @param {{value: string, label: string, onClick: Function}} props - The filter value, the
 *   accessible label and the clear handler.
 * @returns {React.ReactElement|null} The button, or `null`.
 */
function ClearButton({ value, label, onClick }) {
  if (!value.trim()) {
    return null;
  }

  return (
    <Button variant="outline-secondary" aria-label={label} onClick={onClick}>Clear</Button>
  );
}

/**
 * The compact filter bar of an account ledger: description search and date range.
 *
 * @description Text applies after a pause, dates at once (see `useLedgerFilters`). Mount it
 * with a key per context and account, so pending work never crosses accounts.
 * @param {{filters: ({q: string, dateFrom: string, dateTo: string}|undefined),
 *   onChange: Function}} props - The filters of the hash and the handler of new ones.
 * @returns {React.ReactElement} The bar.
 */
export default function LedgerFilterBar({ filters = NO_FILTERS, onChange }) {
  const {
    drafts, changeText, changeDate, clear, clearAll,
  } = useLedgerFilters(filters, onChange);

  return (
    <div className="row g-2 align-items-end mt-3" role="search" aria-label="Ledger filters">
      <FilterField
        id="ledger-filter-q"
        label="Search"
        clearLabel="Clear search"
        value={drafts.q}
        inputProps={{ type: 'search', maxLength: 255 }}
        onChange={changeText}
        onClear={() => clear('q')}
      />
      <FilterField
        id="ledger-filter-date_from"
        label="From"
        clearLabel="Clear from date"
        value={drafts.dateFrom}
        inputProps={{ type: 'date' }}
        onChange={(value) => changeDate('dateFrom', value)}
        onClear={() => clear('dateFrom')}
      />
      <FilterField
        id="ledger-filter-date_to"
        label="To"
        clearLabel="Clear to date"
        value={drafts.dateTo}
        inputProps={{ type: 'date' }}
        onChange={(value) => changeDate('dateTo', value)}
        onClear={() => clear('dateTo')}
      />
      {hasActiveFilters(drafts) && (
        <div className="col-md-auto">
          <Button size="sm" variant="outline-secondary" onClick={clearAll}>Clear filters</Button>
        </div>
      )}
    </div>
  );
}
