# Frontend: configure bill reminders

## Context

Part of [Epic #99: Bill reminders / notifications](https://github.com/darthjee/ward/issues/99). Add the personal, account-level frontend for configuring bill-reminder email opt-in and lead time.

This issue consumes only the contract from #409 and the API implemented by #410. It does not choose data behavior or duplicate backend validation.

**Dependency:** blocked by #409 and #410. #412 may fold the lasting UI/product decisions only after this issue and #410 are complete.

### Problem

An enabled reminder is a personal preference that affects financial data and email delivery. The UI must load the server-authoritative preference, make opt-in explicit, offer only the accepted lead choices and avoid implying that organization members or organization bills receive email.

## What needs to be done

### Chosen solution

Place a **separate Bill Reminders section** on the existing personal **My Account** page. It is not a Bank ledger page and not available in organization context, because My Account is a personal-only route.

The section renders:

- an enabled checkbox/switch;
- a lead-window select with `3`, `7`, `14` days;
- one save button dedicated to reminder preferences;
- explanatory text: “Email one reminder before an unpaid bill is due. Paid, skipped and archived bills are not sent.”

The lead select remains visible when disabled, but saving `{ enabled: false, lead_days }` still means opt-out. A missing server preference displays disabled and `3` as server defaults, but the UI still considers no row to be an opt-out rather than sending an implicit preference.

This UI uses a separate save/loading/error/success state from username, email, password and locale fields, so reminder preferences do not require the current password or accidentally combine with account-profile changes.

### Scope boundaries

**In scope**

- Add `getReminders(context)` and `updateReminders(context, attrs)` to `BankClient`, or the project-matching shared client boundary.
- Load personal preference in `MyAccountController`/a dedicated reminder component.
- Render checkbox, lead select, explanatory text, loading state and save state.
- Strict frontend payload `{ enabled, lead_days }`; no extra fields and no client-created organization recipient list.
- Frontend unit/component tests for success, loading, validation and failure states.
- Update frontend module/UI docs for the account setting.

**Out of scope**

- Backend entity, migration, DTO, route or sweep implementation.
- Spec decisions or alternative lead values.
- Organization preference controls or organization recipient display.
- Recipient email address editing or recipient/address preview.
- Delivery history, delivery status, retry status or a reminder inbox.
- Push/SMS/browser notification setup.
- Per-bill toggles, custom lead windows or a notification center.
- Card statement reminders (#91).

### API contract

Use only:

- `GET /bank/reminders.json`
- `PATCH /bank/reminders.json`

GET response:

```json
{ "enabled": false, "lead_days": 3 }
```

PATCH body allows optional `enabled` and `lead_days` only:

```json
{ "enabled": true, "lead_days": 7 }
```

Frontend behavior:

- Lead values are rendered only as `3`, `7`, `14`.
- The initial server response is authoritative; never persist a competing browser default.
- Save omits unchanged fields only if it can accurately preserve the server merge contract; the simplest implementation sends both fields and is acceptable only if it matches the strict backend DTO.
- 400 lead validation surfaces inline at the lead control where the existing form conventions support it; otherwise the existing page-level error remains authoritative.
- Extra backend fields are ignored by the UI, never echoed, and never sent.
- 404/stale route follows `NotFound`/existing not-found behavior.
- 401 follows existing `ApiClient` refresh/login-modal handling and is not rendered as a reminder validation error.
- Network/5xx failure shows a dismissible or existing inline page alert and leaves the draft fields unsaved.

No response exposes recipient email, owner id or delivery status. The UI must not attempt to display those fields if the backend later includes them.

### UI and state

Choose a dedicated `BillReminderSettings` component or an explicit state block in `MyAccount`, using existing React/Bootstrap patterns and under 300 lines per file.

Required state:

- `loading`: preference GET in progress;
- `enabled`: draft checkbox value;
- `leadDays`: draft selected value;
- `baselineEnabled/baselineLeadDays`: server values for change detection;
- `fieldErrors`: lead validation only if needed;
- `submitError`: server or network save failure;
- `success`: save confirmation;
- button disabled while loading or saving;
- controls disabled while loading/saving.

The loading state must not flash `enabled=false/3` as if it were server state. Until GET resolves, render the existing loading/disabled form convention and controls remain unavailable.

On successful PATCH:

- use the returned preference as the authoritative value;
- reset draft/baseline to that response;
- show “Reminder settings saved.”;
- do not show delivery status or promise that Mail is available.

On failed PATCH:

- preserve enabled/lead draft values;
- do not optimistically update baseline;
- show the existing inline error text;
- clear stale success state.

When GET fails:

- show the existing page-level error convention and leave controls disabled;
- session expiry is handled entirely by `ApiClient`/the login modal;
- do not retry in a component-owned polling loop.

### Organization and context behavior

This setting belongs only to the personal **My Account** route. Organization context never renders the reminder section or calls `/orgs/:id/bank/reminders.json`. Organization switching cannot expose the personal preference because My Account is personal-only.

No organization recipient/member UI, organization opt-out copy or organization email promise is added in this issue.

### Email availability copy

Mail disabled or misconfigured is deployment state. The backend preference API does not expose delivery availability in the accepted contract, so the frontend must not add a green/success “email is active” promise.

Allowed copy should explain preference/elegibility only:

- “Email one reminder before an unpaid bill is due.”
- “Paid, skipped and archived bills are not sent.”

Do not render a recipient address or say that a message has been delivered.

### Alternative solutions considered

- **Extend the existing profile Save button** — rejected: username/password/locale and reminder preference are independent, and profile validation/current-password rules could block or misrepresent reminder changes.
- **Per-bill reminder switches** — rejected: the accepted MVP is one personal owner preference; per-bill UI would require new backend data and identity design.
- **Organization-member recipient controls** — rejected: recipient authority and member opt-in are outside the accepted spec.
- **Polling or delivery-status display** — rejected: no accepted status API and no need for an inbox in this issue.
- **Browser/push notifications** — rejected: separate service, permission and lifecycle contract outside Epic #99.
- **Automatic opt-in** — rejected: violates explicit personal consent.
- **A localStorage default** — rejected: preference source of truth is server state and missing state means disabled/default.

### Edge cases

- GET returns missing-row behavior `{ enabled: false, lead_days: 3 }`: controls prefill disabled/3.
- Save disable/no existing row: sends strict PATCH and succeeds as server creates/updates the preference.
- Save only lead while enabled: sends enabled and the selected lead, or a valid partial payload if #410 exposes strict merge support.
- No-change save: preferably no PATCH and a neutral “No changes”/disabled save state; never submit an unnecessary write.
- Lead select has no invalid free-text value; DOM tampering is still rejected by backend and surfaces error.
- PATCH 400: keep typed/draft state and show inline/server message.
- PATCH 403/404: use existing permission/NotFound handling, never reveal organization preference existence.
- Session expires: existing auth recovery and login modal wins.
- Mail disabled or changed account email: settings remain preference state only.
- Context switch/remount: reload server preference, no stale cross-context state.
- Stale page response after a remount or logout: use the existing session-expiry/drop behavior rather than applying late values.

### Backward compatibility

- Existing account fields, route, `AccountsClient` behavior and display-locale save flow remain unchanged.
- Existing My Account save does not automatically save reminder preferences; the reminder section has its own save.
- Existing Bank routes and response fields gain no frontend assumptions.
- No route table, hash route or organization context switch is added.
- No Navi/cache warm entry is added; only existing API cache semantics apply.
- Existing specs for My Account must remain green; new reminder fields must not leak into the profile payload or baseline.

### Testing strategy

#### Jasmine/React

- Personal My Account loads `{ enabled:false, lead_days:3 }` and `{ enabled:true, lead_days:7 }` correctly.
- Loading state disables controls and does not show a false server default.
- Save sends exact snake_case fields and no extra profile fields.
- Enable/disable and lead `3/7/14` state changes.
- No-change save sends no PATCH or clearly disabled Save behavior.
- Successful PATCH applies response as baseline and shows success.
- Failed 400/5xx/network PATCH preserves draft and shows existing inline/page error; stale success clears.
- Session-expiry rejection does not display as a local reminder error.
- GET failure preserves existing account form behavior and disables reminder controls.
- Organization context behavior is absent; no reminders route is called.
- Text and server values are React-escaped; no email/address/delivery-history fields render.

#### Client

- `getReminders(PERSONAL)` calls `GET /bank/reminders.json`.
- `updateReminders(PERSONAL, { enabled, lead_days })` calls `PATCH /bank/reminders.json` and whitelist sends no extras.
- Existing `BankClient`/`contextPath` conventions remain green.

#### Compatibility

- My Account profile/locale/password specs remain green.
- Frontend Jasmine suite, lint and Vite build pass in Docker Compose.
- No new package, polling, or browser notification dependency is added.

### Owning module and data flow

- Frontend owner: Auth **My Account** page for placement; HTTP consumer: existing Bank context-aware client.
- Backend owner remains Bank for preferences and delivery.
- UI consumes no Auth or Bank service directly; all reads/writes use `ApiClient`/`BankClient`.
- No new frontend state store or module; component/controller state is sufficient.

### Data sensitivity and security

- Preference is a personal setting; never surface it under organization context.
- Do not render or submit recipient email.
- React escapes all server/user strings.
- No reminder payload is logged or persisted by browser storage.
- Existing 403 permission event and 401 auth recovery behavior remain authoritative.
- The UI does not display Bill names, due dates or delivery state, which are not returned by the preference contract.

### Memory and caching

- One settings GET and one optional PATCH; no polling or background reminder queue.
- No cache warm entry or public reminder route.
- Existing `user-scoped` GET and `never` PATCH cache classes remain backend concerns and require no frontend cache key workaround.

### Responsible agent

**frontend**, with **backend** contract review and existing **Auth My Account**/**Bank client** patterns.

## Acceptance criteria

- [ ] #409 contract and #410 API are merged before implementation.
- [ ] The setting appears in personal My Account and nowhere in organization context.
- [ ] It loads the server-authoritative preference and does not invent a browser default.
- [ ] It renders enabled/disabled and lead choices `3/7/14` only.
- [ ] Save is independent of profile/password/locale save.
- [ ] PATCH sends no extra fields and preserves draft values on failure.
- [ ] Loading/session/400/404/403/5xx/network behavior follows existing frontend patterns.
- [ ] Paid/skipped/archived copy is accurate and no delivery-success promise is shown.
- [ ] No recipient email, delivery history or organization recipient controls are rendered.
- [ ] Existing My Account and Bank Jasmine specs remain green.
- [ ] Frontend Jasmine, lint and Vite build pass through Docker Compose.
- [ ] Permanent UI documentation links the setting to its account route and states the personal-only scope.
