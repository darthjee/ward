# Frontend: credit-card accounts and statement bills

## Context

Part of [Epic #91: Credit card accounts](https://github.com/darthjee/ward/issues/91). Add the frontend implementation for credit-card accounts and integrate their derived statement occurrences into the existing Bank and Calendar UI.

This issue consumes the contracts delivered by #402 and #403. It adds no backend behavior and does not implement card-number entry or credential, statement-import or auto-payment features.

Ward has no credit-card account section or card-specific UI, and the existing account and Calendar components only know regular, debt, investment and provider-expense account types. Users need a card list/detail/create/edit flow and card statement entries that use the existing bill actions rather than a second bill system.

## What needs to be done

### Chosen solution

Use the existing parameterized account UI and the existing Calendar/Pay/Skip/Undo components:

- Add a **Credit cards** Bank menu section and route family:
  - `<ui>/credit-cards`
  - `<ui>/credit-cards/new`
  - `<ui>/credit-cards/:accountId`
  - `<ui>/credit-cards/:accountId/edit`
- Add a `credit_cards/` frontend resource folder with list, detail, create and edit pages/helpers/controllers following `debts/`, `investments/` and `providers/`.
- Extend `TypedAccountsClient` and `BankClient` with `listCreditCards`, `createCreditCard` and `updateCreditCard`. Use the generic account routes, `type: "credit_card"` and nested `credit_card` payloads; no separate card API client or route namespace is needed.
- Add `credit_card` to wrong-type guards, section routing, context switching and `SECTION_BY_TYPE` mappings.
- Reuse the shared account list/detail/ledger/form pieces. Card pages only customize labels, nested fields and allowed shortcuts.
- Reuse the existing Calendar entry, totals, month/list/agenda, Pay dialog and Pay/Skip/Undo actions. Add `credit_card` to kind-specific routing and account-source handling.

#### Card UI contract

- A card list has name, issuer/institution, masked optional account reference, currency and current balance. It also keeps the shared archived toggle and no cross-currency grand total.
- A card detail shows the shared header, current balance and generic ledger. Positive card balances mean a credit/overpayment; purchases/charges are negative and payments/refunds are positive. Do not relabel the generic ledger or invent a card-kind transaction column.
- Card detail includes the cycle information from #402: closing day, due day, bills-from date, Calendar visibility and default paying account. It also links/loads statement bill history through the existing account bill-history route.
- Card create/edit relabels **Bank**/institution as appropriate and hides opening-balance entry unless it is retained by the shared form; the backend still requires the card opening balance to be `"0"`. Opening date defaults to today.
- Cycle fields use native number/select inputs or the shared form controls:
  - `closing_day` and `due_day` 1–31, validated as a pair;
  - `bills_from` date;
  - `show_in_calendar` checkbox;
  - `paying_account_id` regular-account select of the same currency.
- The UI explains month-end clamping and that clearing both cycle days disables statement occurrences. It never claims that a due date is a bank promise or a card amount is automatically paid.
- Card create/edit sends only whitelisted account and nested fields. No full card number or CVV field is added.

#### Calendar integration

- Add `credit_card` to occurrence kind handling.
- Card entries are named by the card account and link to the card detail page.
- The existing Pay dialog pre-fills `expected_amount`, today, the card's default paying account and no `record_charge` field. Card entries use the account-level route:
  - POST `<base>/accounts/:accountId/occurrences/:dueDate/payment.json`
  - DELETE the same route for Undo.
- `Pay` and `Skip` call the existing account-occurrence methods. `Skip` sends only `{ status: "skipped" }`.
- `CHARGE_KINDS` remains limited to `provider_bill` and `bill`; `credit_card` never sends `record_charge`.
- Successful actions reload the visible Calendar data. A 409 duplicate-payment response reloads it. A 404/409 archived or role-related response follows the existing error alert behavior.
- Statement history is available from the card detail/list of bill history if #403 exposes it through the existing account route. It reuses `BillHistory`, pagination and `off_schedule` badges; no second history component is created.

### Alternative solutions considered

- **A separate card API/controller and payment UI** — rejected. #402/#403 provide generic account and bill routes and the existing UI is parameterized around account types.
- **Card-only ledger or statement components** — rejected. Cards reuse the generic transaction ledger and reconciliation; only labels and shortcuts differ.
- **Create provider-bill rows for cards** — rejected. It would fabricate provider/accountant semantics and duplicate the Calendar bill source model.
- **A third-party card or bank integration** — rejected. Ward only records user-entered ledger transactions and never connects to a bank or executes payments.
- **Store card numbers/CVV in the frontend** — rejected. The backend contract excludes them and the account number field remains only an optional masked reference.
- **Build card payment state in React** — rejected. Calendar and bill history are server-derived and payment state comes from `bank_bill_payments` through existing API responses.
- **Add a separate card statement page** — rejected for this issue. Card statements appear as existing Calendar occurrences and existing bill history; a dedicated statement-list page is deferred unless #403/#404 behavior proves it necessary.

### Scope boundaries

In scope:

- Credit-card client methods and whitelisting/spec coverage.
- Bank menu, route table and section/context mappings.
- Card list/detail/create/edit pages and shared controls.
- Card cycle and default-paying-account form fields, validation and server-error presentation.
- Card detail ledger and statement/bill-history integration.
- `credit_card` Calendar kind, source name/link and account-level Pay/Skip/Undo routing.
- Wrong-type deep links, stale context, not-found, role-gate and archived states.
- Permanent frontend and Bank UI docs for the final card behavior.
- Jasmine specs for client, helpers/controllers and user-visible page behavior.

Out of scope:

- Backend account, cycle, bill, payment or migration behavior (#402/#403).
- Full card number, CVV, PIN or bank credential fields.
- Bank connection, Open Finance, statement import, CSV/card statement parsing or auto-pay.
- Executing money movement; only recording the existing ledger/transfer pair is supported.
- Currency conversion or cross-currency totals.
- Projected balances, card rewards, credit limit, interest accrual or amortization.
- A dedicated statement PDF, receipt, statement reconciliation page or separate statement entity UI.
- Statement audit log or card-transaction categorization beyond the existing shared category control.

### Edge cases

- `#402/#403` contract mismatch: if final API field names differ, the implementation follows the refined backend contract; no frontend-only aliases or duplicate payload fields are added.
- Closing/due day pair is partial or invalid: keep typed values, show a field error and do not send a half-configured pair. Clearing both is allowed and disables the cycle.
- 29–31 day values: the form accepts 1–31 and explains month-end clamping; it does not pre-clamp API values without backend feedback.
- `bills_from` set mid-month: display the date as entered and rely on #403 for the first occurrence; do not precompute/guess statement dates in the UI.
- Archived card: shared read-only detail/banner, only unarchive/rename controls, no ledger writes or card cycle edits, and no Pay/Skip actions for hidden occurrences.
- Opening balance: create/edit values are forced to zero for card accounts. A stale edit/unsupported API `400` keeps the form values and shows the server message.
- Default paying account deleted/archived/currency-mismatched: empty/required in the form and no stale default selection.
- Calendar card entry: no `record_charge` control, account route, card detail link and no provider/one-off bill edit link.
- Duplicate, cleared-transaction or concurrent 409: keep/close the modal appropriately and reload; never optimistically mark paid.
- 422 invalid currency/account body: retain `paid_on`, amount and account selection and show the page/form error.
- 404 card or stale occurrence: render NotFound or reload Calendar/return the entry to open state according to the existing page convention.
- Organization role: hide admin-only card New/Edit/Archive/Unarchive/Delete and payment Undo; direct URL shows PermissionDenied. Pay/Skip remain available to `user` where the backend allows it.
- Context switch: land on the card list in the new context, never deep-link the same card id.
- Wrong-type card deep link under another account section: redirect to `<ui>/credit-cards/:accountId` using the existing wrong-type guard.
- Multiple currencies: format each card/entry in its own currency and never show a grand card or statement total across currencies.
- Network/5xx: keep entered form values and show a dismissible alert with retry where the shared pattern provides retry.

### Backward compatibility

- Existing account routes, regular/debt/investment/provider UIs and `SECTION_BY_TYPE` behavior remain intact.
- `credit_card` is added to route guards and account-kind enums; unknown account/occurrence kinds remain harmless only until backend/frontend contracts are synchronized.
- Existing debt/provider/one-off Calendar entries keep their links and routes. `CHARGE_KINDS` and payment-body whitelists are unchanged for existing kinds.
- Existing display-locale, owner-context, hash-routing and account-form conventions remain unchanged.
- No existing API request shape is renamed or repurposed.
- Existing stored data and migrations are handled only by #402/#403; this issue adds no migration or cache-format change.

### Testing strategy

#### Client specs

- `listCreditCards`, `createCreditCard`, `updateCreditCard`, nested payload whitelisting and context-aware paths.
- `credit_card` Calendar kind routes Pay/Skip/Undo and omission of `record_charge`.
- Existing debt/provider/one-off client behavior remains green.
- Session-expired, network and API error handling continue to use `ApiClient` conventions.

#### Page/component specs

- Card list: active/archived rows, sorting, empty state, not-found and 5xx retry behavior.
- Card detail: ledger, balance, cycle fields, wrong-type deep link, role-gated actions and archived banner.
- Card create/edit: opening balance, paired cycle fields, `bills_from`, default paying account, month-end help and keep-values-on-error behavior.
- Card history: pagination, `off_schedule`, paid/skipped/undo and no-history state.
- Calendar list/month/agenda: card entry name/link/amount/date/status and no charge control.
- Pay dialog: card default paying account, required amount/account, keep-values on 422/409 and reload on success.
- Personal and organization contexts; direct stale organization links and context switching.
- Role matrix: member/user/admin and global-admin/no-membership behavior where the frontend receives 403/404.

#### Test execution

- Run Jasmine frontend tests and coverage through `docker-compose run ward_fe yarn test` (or the project's current frontend test command).
- Run `docker-compose run ward_fe yarn lint` and `docker-compose run ward_fe yarn build`.
- Verify the number and names of existing specs remain unchanged except for intentional additive card specs and keep coverage from dropping.
- Browser/manual smoke test under Personal and at least one organization: menu, create, list/detail/edit/archive/unarchive, ledger, Calendar and statement pay/skip/undo.
- No spec or component file name changes are required solely by the card feature unless it matches the existing per-source/per-concern layout.

### Owning module and data flow

- Owning frontend area: **Bank**, with existing Bank `components/`, `client/bank/`, `utils/routing/` and shared owner-context pieces.
- No new frontend module or package is needed. Card code follows the existing type-submenu parameterization rather than a separate app section.
- Backend data flow remains: frontend calls `BankClient`/`CalendarClient`; the lazy Bank backend returns account, ledger, bill/history and Calendar data through owner-scoped routes.
- No direct cross-module frontend data access or browser-to-browser integration is introduced.
- The frontend never changes its account/ledger model outside the backend's HTTP payload contract.

### Data sensitivity and security

- Card account and ledger data is financial personal data. It inherits the backend ownership and role checks and is never shown to a mismatched owner/context.
- Organization members read; admin-only account structure and undo controls follow `ACTIONS` and `useCan`.
- Global admins are not implicit organization members and receive the backend 403/404 behavior as the owner-context rules define.
- Render names, notes, descriptions and server-provided text through React escaping; never use `dangerouslySetInnerHTML`.
- Never add full card-number/CVV fields, storage, logs or browser console payload logging.
- API errors and form values stay in page memory only; no card credential or statement PDF is persisted by the frontend.

### Performance and memory

- Reuse shared list/detail loads and the existing batched account/ledger/Calendar requests. Do not add one request per card or statement.
- Keep the Card pages within the existing 300-line-file and complexity-10 limits by extracting helpers/controllers/hooks.
- Card fields are small; no heavy dependency or client-side calendar/statement calculation is needed.
- Reuse existing locale/currency formatters and no cross-currency aggregation.
- Card UI adds no idle frontend process or cache warmer work.

### Caching

- Frontend code consumes the existing Bank cache classes; no route or cache implementation changes are in this issue.
- Account and Calendar writes trigger the existing backend cache invalidation and UI reload behavior.
- No public frontend API route or Navi warm-up is added.
- Session and owner-context switches continue to preserve the existing cache/key behavior.

### Responsible agent

**frontend** (with backend coordination on the final field names and `credit_card` kind shape).

### Dependency and sequencing

- Blocked by #402 and #403. It must wait until the exact card nested fields, account route behavior and Calendar occurrence shape are stable.
- #402 establishes account fields/cycle contract; #403 establishes statement occurrence and payment/history behavior; #404 adds the UI.

### Documentation updates

Update permanent docs in the same PR:

- `docs/agents/modules/bank/ui.md`: add the Credit cards menu, route family, list/detail/create/edit and ledger behavior.
- `docs/agents/modules/bank/ui/calendar.md`: add `credit_card` entries, account-level payment route and no charge control.
- `docs/agents/modules/bank/ui/providers-and-bills.md`: document card history alongside account bill history only if it belongs in that concern page; otherwise keep card history on the card detail page docs.
- `docs/agents/architecture/frontend.md`: add `credit_cards/` to the Bank component tree and `credit_card` to type/context guidance.
- `docs/agents/modules/bank/debt.md` or `credit-card.md`: link UI behavior to the backend cycle contract and defer card statement mechanics to #403.
- Update route or client references that currently enumerate account types and add `credit_card` to the frontend JSDoc/type lists.

## Acceptance criteria

- [ ] A Credit cards Bank menu section and the list, new, detail and edit routes exist and follow the existing type-submenu pattern.
- [ ] `TypedAccountsClient` and `BankClient` expose `listCreditCards`, `createCreditCard` and `updateCreditCard`, sending only whitelisted account and `credit_card` fields.
- [ ] Card list, detail, create and edit behave as described in the card UI contract, including cycle fields, paying account, role gating, archived and wrong-type states.
- [ ] `credit_card` Calendar entries link to the card and support Pay, Skip and Undo through the account-level routes, without `record_charge`.
- [ ] Card statement history is shown on the card detail using the existing `BillHistory`.
- [ ] Permanent frontend and Bank UI docs describe the card behavior.
- [ ] Jasmine specs cover the new behavior; frontend tests, lint and build pass in docker-compose.
