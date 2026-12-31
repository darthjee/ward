# Filter bar UI

A standalone component with its logic in a plain controller, since the specs have no DOM
renderer to drive effects.

- New `LedgerFilterController`: takes `apply(filters)` and injectable timers. Text changes are
  debounced by 300 ms; a date change cancels the timer and applies at once, including the latest
  typed text; clearing one control or all cancels the timer; `dispose()` cancels on unmount. An
  apply that equals the current filters does nothing.
- New `LedgerFilterBar.jsx`: labeled search input (`type="search"`, `maxLength={255}`), two
  `type="date"` inputs, a clear control per active value and **Clear filters**, rendered only
  when something is active. Cancel pending work on unmount and when the account or context
  changes.
- Keep local drafts for all three inputs. A date input controlled directly by the hash would be
  reverted until `hashchange` arrives, which breaks keyboard entry.
- Resync the drafts when the hash filters change from outside (Back/Forward, links), without
  overwriting text that only differs by surrounding spaces, and drop any pending timer. Use a
  render-time previous-value adjustment (the `react-hooks` lint rules reject `setState` in an
  effect).
- `AccountDetailHelper`: render the bar above the "Ledger" heading in `renderLoaded`, and also
  when there is no data and `loadError.kind === 'validation'` (private `renderX` function).
  Set `hasTransactions` to `hasActiveFilters(state.filters) || total_count > 0`. Pass the filters
  into `hrefFor` (pagination and `firstPageHref`).

Note: browsers may emit partial years while a date is typed (for example `0002-01-01`), which
applies at once as the issue asks. Check this manually; if it is disruptive, raise it before
adding any delay to date changes.

Specs: controller with fake timers (debounce, latest value wins, cancel on clear and dispose,
immediate date, equal and reversed ranges kept as typed); component markup (labels, values, clear
controls only when active); helper (bar on each of the four section helpers, bar on a `400`
without data, no Delete while filtering, filtered pagination hrefs, opening-row-only result, page
past the last).

## Files to Change

- `frontend/assets/js/components/resources/bank/common/detail/controllers/LedgerFilterController.js` (new)
- `frontend/assets/js/components/resources/bank/common/detail/LedgerFilterBar.jsx` (new)
- `frontend/assets/js/components/resources/bank/common/detail/helpers/AccountDetailHelper.jsx`
- `frontend/specs/assets/js/components/resources/bank/common/detail/controllers/LedgerFilterControllerSpec.js` (new)
- `frontend/specs/assets/js/components/resources/bank/common/detail/LedgerFilterBarSpec.js` (new)
- `frontend/specs/assets/js/components/resources/bank/common/detail/helpers/AccountDetailHelperSpec.js`
  (split into a new `AccountDetailHelperFilterSpec.js` if it grows past the line limit)
