## Context

Part of [Epic #92: Investment valuation history](https://github.com/darthjee/ward/issues/92). Define and accept the shared technical contract before creating implementation issues. Epic #92 contains the agreed product decisions and should be treated as source material, not permission to reopen settled scope.

The pipeline spec will live at `docs/agents/specs/investment-valuation-history/`, with concern-specific parts. [Fold issue #429](https://github.com/darthjee/ward/issues/429) is the final issue and removes the temporary spec after implementation.

The investment ledger is already the sole source of current value; this feature must derive history and performance from that ledger without introducing separately editable valuation state.

## What needs to be done

Create the pipeline spec and add its hub to `docs/agents/specs.md`. Define the model/data migration, derived balance series, classification and legacy mapping, performance calculation, API, UI, ownership/security, cache behavior, and complete test matrix. Include a complete Fold map and explicit Future epics for anything deferred beyond Epic #92.

### Decisions to carry into the spec

- The ledger balance is the only current-value source. History is derived from the opening anchor and investment transactions; no snapshot table or stored current-value field.
- The opening anchor is the starting point. Transactions before the opening date affect the virtual opening row, not balances on/after that date. Include range boundary balances, carry values over inactive dates, and do not persist daily points.
- Keep generic transaction routes/entity. Add optional investment-only movement classification: `application`, `withdrawal`, `yield`, `other`; external cash flows are application/withdrawal only. Generic transactions on an investment choose a class; existing shortcuts set theirs; edits preserve the class unless changed. Other account types do not expose this investment-only field.
- Deterministically classify existing investment transactions: exact case-insensitive legacy descriptions `Application`, `Withdrawal`, `Yield` map to those classes; every other row maps to `other`. Never infer from amount sign or free text.
- Investment gain is ending balance minus beginning balance minus net external cash flows. Percentage uses Modified Dietz, with transaction dates and inclusive period boundaries consistently defined. Applications are positive investor contributions; withdrawals are negative. If the denominator is zero or negative, return gain with percentage `null` and explain unavailability. Zero-length periods have no percentage; reject reversed ranges.
- “Since inception” begins at the account opening date and opening anchor. Use integer minor units and decimal-safe percentage arithmetic.
- Keep all values in the investment account currency; no cross-account aggregation/conversion. Existing Update value action remains a Yield transaction for broker value delta; zero delta creates no transaction.
- Detail page retains balance and ledger, adding a range selector, historical chart, gain and Modified Dietz return. Include fixed ranges plus custom range and clearly label currency/range.
- Existing ownership/organization-role rules apply. Reads are `user-scoped`, writes `never` cached; no Navi warming. Archived investments remain readable and are read-only. No future-dated or projected values.
- Backdated create/edit/delete recomputes derived results; no stale snapshot cache. Preserve regular/debt/provider/credit-card route and response contracts. Keep per-asset holdings, imports, automatic yield, taxes/fees and currency conversion out of scope.

The spec must make exact API shapes, date validation/boundary semantics, same-day ordering, empty-history behavior, migration constraints, and all return arithmetic explicit enough that backend and frontend do not invent separate interpretations. Do not implement production code or migrations here.

### Suggested spec parts

- `model.md`: classification storage, constraints, and deterministic legacy migration.
- `history-and-returns.md`: anchor, range points, ordering, Modified Dietz, date and empty/zero semantics.
- `api.md`: request/response shape, validation, compatibility and cache classes.
- `ui.md`: chart, ranges, classified entry/edit, archived/empty/error states.
- `security.md`: ownership, organization roles, archive and privacy rules.
- `testing.md`: required migration, arithmetic, authorization, compatibility and frontend tests.

## Scope boundaries

**In scope:** a shared design contract for classification, deterministic migration, derived history/returns, API/UI, security/cache, compatibility, tests and fold destinations.

**Out of scope:** implementation, production migrations, per-asset holdings, broker imports, automatic yield/fee/tax computation, snapshots, cross-currency reporting, and changes to investment ownership.

## Sequencing

1. This issue writes the accepted spec; no implementation issue is created until it closes and the hub is `Ready`.
2. After this issue closes, create the sequenced backend and frontend implementation issues from the accepted spec, with explicit dependencies and links to the hub. Backend contract/schema/history work precedes frontend consumption.
3. #429 folds lasting decisions into permanent docs after implementation is complete.

## Solution

On top of the decisions above, the spec settles these contract points (reasons under Autonomous decisions):

- One read route, `GET <base>/accounts/:accountId/history.json?from=&to=`, returns the currency, the effective range, the beginning and ending balances, the net external cash flow, the gain, the Modified Dietz percentage or the reason it is unavailable, and the series points.
- The percentage is a decimal string in percent units with 2 decimals, computed with integer arithmetic.
- Every real transaction row of an investment account returns a non-null `classification`, and the ledger shows it.
- The legacy mapping ignores letter case only, with no accent-insensitive or trailing-space matching.

## Acceptance criteria

- [ ] A pipeline hub exists at `docs/agents/specs/investment-valuation-history/README.md` with `Origin: #92` and `Folded by: #429`.
- [ ] Hub and concern parts resolve the decisions above; each part has GitHub Reference and Required tests sections.
- [ ] Hub contains a complete Fold map and explicit Future epics if needed.
- [ ] The hub is indexed in `docs/agents/specs.md` with the pipeline status.
- [ ] No production code, migration or implementation issue is created before the contract is ready.
- [ ] The resulting backend/frontend issues can implement the contract without further product decisions.

## Responsible agent

**architect**, with **backend**, **frontend**, **data-access** and **security** review.

## Autonomous decisions

- **Scope boundaries:** as stated in Scope boundaries; this issue delivers only the spec and its `docs/agents/specs.md` row, and the backend/frontend implementation issues are created after it closes (Sequencing and Acceptance criteria state it).
- **Alternative solutions:** history stays derived from the ledger; a stored current value and a snapshot table stay rejected (Epic #92 and `modules/bank/investment.md`).
- **Hub status:** the spec PR leaves the hub and its index row as `Ready`, since no enhancement issue is planned (the `Ready` rule in `docs/agents/specs.md`).
- **Opening anchor:** investment accounts already force `opening_balance` to `0`, so since inception starts at 0 on the opening date and the first application counts as a cash flow (existing rule in `modules/bank/investment.md`).
- **Linked transfers, new:** creating a transfer sets `application` on an investment destination and `withdrawal` on an investment source, including both sides of an investment-to-investment transfer; the transfer body gains no field (assumption: smallest change that keeps returns correct, as the direction is explicit in the request).
- **Linked transfers, existing rows and linking:** linking, unlinking and mirrored edits never change a classification; legacy transfer rows follow the stated description mapping and so become `other` unless they match it, and the spec says the user can reclassify them by editing (stated migration rule).
- **API default:** `classification` is optional on investment transaction create and defaults to `other`, the UI makes the user choose it, and sending it for another account type is a `400` (assumption: backward compatible with clients that do not send it).
- **Sign and classification:** the server does not require a sign per classification, and cash flows use the signed amount of `application` and `withdrawal` rows; the shortcuts keep their current signs (assumption: smallest scope, and migrated rows are not guaranteed to be sign-consistent).
- **Locked rows:** `classification` stays editable on reconciliation-cleared rows, like `description`, because it changes no balance (assumption: lets legacy `other` rows be corrected); roles and the archived-account lock apply unchanged.
- **Date boundaries:** `from` and `to` are inclusive calendar dates; the beginning balance is the balance at the start of `from`, the ending balance is at the end of `to`, and a cash flow counts from the start of its date (existing start-of-day anchor convention).
- **Modified Dietz weights:** the period length is `to - from + 1` days and a flow dated `d` weighs `(to - d + 1) / length`; `from == to` is the zero-length period, with gain reported and percentage `null` (assumption: consistent with inclusive start-of-day boundaries).
- **Range limits:** `to` follows the ledger limit of UTC today + 1 and a later value is a `400`; a `from` before the opening date is clamped to it and the response states the effective range; a range ending before the opening date is an empty series (assumption: smallest behavior that never invents data).
- **Range defaults:** `from` defaults to the opening date and `to` to the later of UTC today and the latest transaction date; the UI offers 1 month, 1 year, since inception (selected by default) and custom (assumption: the series end then matches the current balance).
- **Series points and ordering:** one end-of-day point per date with activity plus the two boundaries, so same-day rows collapse into one point and their order does not affect results; no daily points are stored or generated (stated in the issue).
- **Backward compatibility:** non-investment responses and routes are unchanged, the migration adds a nullable column backfilled only for investment accounts, and account `type` cannot change (existing `UpdateAccountDto` rule).
- **Testing strategy:** the matrix in `testing.md` covers the Verification section of Epic #92 plus the transfer classification, cleared-row edit and range-limit cases above (parent issue).
- **Performance and security:** the history is computed on read from the existing `(account_id, date, id)` index, with owner-scoped queries, the uniform `404` and no logging of financial bodies (existing bank conventions).
- **Owning module:** the existing lazy `bank` module; no new module and no access to other modules' data (existing module layout).
- **Data sensitivity and ownership:** personal or organization financial data, under the existing ownership and role rules (stated in the issue).
- **Memory footprint:** no new backend dependency or resident code, and the spec defaults to an inline SVG chart with no charting library (assumption: smallest footprint, as the frontend has none today).
- **Caching:** the new reads are `user-scoped`, writes stay `never` with the existing owner-prefix invalidation, and Navi warms nothing (stated in the issue).
- **History route:** one `GET <base>/accounts/:accountId/history.json?from=&to=` under the personal and organization bases returns both series and performance, with the same minimum role as the ledger read and no pagination (assumption: smallest surface, as points are bounded by dates with activity).
- **Non-investment account on the history route:** the uniform `404` (assumption: consistent with the shared "404 before 403" rule and reveals nothing).
- **Percentage format:** a signed decimal string in percent units with exactly 2 decimals, rounded half away from zero and computed exactly from integer minor units and day counts, or `null` (assumption: the spec needs one format and this keeps floating point out).
- **Unavailable return:** the response gives a machine-readable reason, `before_opening_date`, `zero_length_period` or `non_positive_denominator`, checked in that order, and the UI words the explanation (assumption: smallest way to explain unavailability without server-side wording).
- **Empty series values:** when the range ends before the opening date, `points` is empty and the effective range, balances, net cash flow, gain and percentage are `null` (assumption: never invents data for dates outside the account's history).
- **Validation order:** defaults are applied first, then a reversed range is a `400`, then `from` is clamped to the opening date (assumption: a deterministic order that rejects every reversed request).
- **Classification on responses and edits:** every real row of an investment account carries a non-null `classification` wherever the transaction object is returned, the virtual opening row and other account types omit the key, and a PATCH sending `null` or sending it for another account type is a `400` (the issue's compatibility rule and Epic #92).
- **Legacy description matching:** the migration ignores letter case only, so accented or space-padded variants map to `other` even if the column collation would treat them as equal (the "exact case-insensitive" rule in the issue).
- **Ledger and chart presentation:** ledger rows of an investment show their classification, with no filter added, and the chart is a step line because balances carry forward (assumption: lets users find `other` rows to correct without widening the scope).
- **Fixed range presets:** 1 month and 1 year are computed by the frontend as the same day one calendar month or year before today, clamped to the month end, with `to` omitted (assumption: no extra API parameter).
