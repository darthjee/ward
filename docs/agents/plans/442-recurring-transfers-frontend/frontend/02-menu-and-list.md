# Menu, routes and list page

- Add `['Scheduled transfers', '/bank/transfer-schedules']` to `BANK_MENU_ENTRIES`, immediately before Calendar.
- Register `/bank/transfer-schedules` → `bank-transfer-schedules` in `ROUTES_CONTEXT`, add the `SECTIONS_CONTEXT` row so a context switch from any schedule page lands on the list, and map the page in `AppHelper`.
- List page: paginated by the hash `?page=N` (`pageFromHash`, `BankPagination`). Each row shows the description (or "source → destination") linking to the detail, both accounts, the amount in `schedule.currency`, frequency, next nominal date (a dash when `null`), status and a blocked warning with its readable reason.
- **New scheduled transfer** button (in the header and the empty state) only with `ACTIONS.WRITE`.
- States: loading, error alert with Retry, `NotFound` on `404`, empty state. A late answer is dropped (`buildLoadEffect`).
- User text is rendered as plain React children only.

Relies on: [api-ui.md](../../../specs/recurring-transfers/api-ui.md#screens), [lifecycle.md](../../../specs/recurring-transfers/lifecycle.md#states), [security-operations.md](../../../specs/recurring-transfers/security-operations.md#privacy), [testing.md](../../../specs/recurring-transfers/testing.md#frontend)

## Files to Change
- `frontend/assets/js/components/common/header/bankMenu/helpers/BankMenuHelper.jsx` — menu entry (and its comment).
- `frontend/assets/js/utils/routing/routes.js` — route and section rows.
- `frontend/assets/js/components/helpers/AppHelper.jsx` — page mapping.
- `frontend/assets/js/components/resources/bank/transfer_schedules/pages/BankTransferScheduleList.jsx` — new page.
- `.../transfer_schedules/pages/hooks/useScheduleList.js` — load state.
- `.../transfer_schedules/pages/helpers/BankTransferScheduleListHelper.jsx` — header, table, empty state, pagination.
- `frontend/specs/...` — page, hook and helper specs; update `BankMenuHelperSpec.js`, `BankMenuSpec.js`, `AppHelperSpec.js`, `sectionTargetSpec.js`, `HashRouteResolverSpec.js` (menu order, context switch, empty, pagination, roles, error, `404`).
