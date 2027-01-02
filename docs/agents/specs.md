# Feature Specs

Permanent hub for **feature specs**: temporary, agreed definitions of a multi-issue feature that
its implementation sub-issues build against. This hub is never deleted; the feature folders it
lists are.

## Purpose

`docs/agents/specs/<feature>/` holds one feature's definition while its sub-issues are being
built. While the folder exists, it is the **source of truth** for that feature: implementation
issues read it instead of making their own decisions about the data model, API, security or UI.

A spec folder is not a plan and not an issue file:

| Folder | Holds | Lifetime |
|---|---|---|
| `issues/` | One issue's description | Until that issue is merged |
| `plans/` | One issue's implementation steps | Until that issue is merged |
| `specs/<feature>/` | The shared definition several issues and plans point at | Until the feature's last sub-issue folds it into the permanent docs |

## Lifecycle

1. A feature's **first** sub-issue writes the specs under `docs/agents/specs/<feature>/` and adds
   an entry to [Active specs](#active-specs) below.
2. The implementation sub-issues build against the specs. A sub-issue that changes a decision
   updates the spec **in the same PR**.
3. The feature's **last** sub-issue folds the lasting content into the permanent docs
   (`product.md`, `modules/`, `backend/routes/`, `environment-variables.md`, …).
4. Before the spec folder is removed, that last sub-issue **creates a GitHub epic for each
   entry in the feature's [Future epics](#conventions) section**, so nothing deferred is lost.
   The created epics' URLs are recorded where the lasting docs mention the deferred concern,
   and in the "Follow-up epics" column of the [Completed specs](#completed-specs) entry.
5. That last sub-issue then deletes `docs/agents/specs/<feature>/` and moves its entry from
   [Active specs](#active-specs) to [Completed specs](#completed-specs), pointing at the permanent
   docs that now hold it.

This hub itself is **permanent**: it is never deleted, even when no spec is active. When no
feature is in progress, [Active specs](#active-specs) reads "none".

Root instruction files (`AGENTS.md`, `CLAUDE.md`) and the doc indexes (`index.md`, `summary.md`)
link to this hub, never to a feature's spec folder. When a spec is added, moves or completes, only
this file changes.

## Conventions

- **One `README.md` per feature**: overview, purpose, scope, the product decision behind it, and
  an index linking every other file in the folder.
- **Files split by concern** (e.g. `model.md`, `api/…`, `security.md`, `ui/…`), so each
  implementation sub-issue reads only what it needs. The `README.md` maps sub-issues to files.
- **Subfolders for variants or areas** (e.g. `api/auth.md`, `api/admin.md`).
- **Every file ends with**:
  - a **Reference** section — external sources linked by their GitHub web URL
    (`https://github.com/<owner>/<repo>/blob/main/<path>`, commits and issues by URL), **never** a
    local file-system path;
  - a **Required tests** section, next to the rules it verifies.
- **Future epics**: a feature's `README.md` may have a `## Future epics` section listing every
  concern the specs defer, each with enough detail to seed an epic (what it covers, the decisions
  it must respect, the spec file it comes from). Deferred concerns are recorded there and **not**
  opened as GitHub issues while the spec is active; the epics are created at fold time (see
  [Lifecycle](#lifecycle)).
- Specs describe **decisions**, not code. They name existing code only to point at the file or
  convention to change.

## Pipeline specs

A pipeline spec is created by the issue pipeline and is identified by an `Origin` hub field. It follows the lifecycle below instead of the general one. Standalone specs ignore this section.

### Hub fields

A pipeline hub carries its fields as a bullet list directly under its H1 title, with this exact line syntax:

```markdown
- **Status:** <value>
- **Origin:** #N
- **Folded by:** #N
```

- A hub is a pipeline spec when it declares `- **Origin:** #N`. Any other hub is a standalone spec, keeps whatever status form it uses, and is not rewritten.
- `Origin` and `Folded by` are required on pipeline hubs and absent on standalone hubs.
- `Origin` names the issue the spec came from. `Folded by` names the fold issue. It is required from generation onward, because the first split creates the fold issue, so its number is known when the hub is written.
- `Origin` and `Folded by` take a bare `#N` in the same repository. URLs and cross-repository references (`owner/repo#N`) are invalid.
- The field lines are not a section.

### Fold map

Every pipeline hub carries a `## Fold map` section: a two-column table that says where each piece of the spec goes when the spec is folded.

```markdown
| Part / section | Destination |
| --- | --- |
| hub: Goal, Scope | `drop` |
| `part.md` | `docs/agents/<file>.md` |
| `other.md`: Section, Section | `docs/agents/<file>.md` (note) and `docs/agents/<other>.md` |
| `other.md`: Section | `drop` (reason) |
```

- **Row labels** take three forms: `` `part.md` `` (the whole part), `` `part.md`: Section, Section `` (a part mapped by section), and `hub: Section, Section` (hub sections). When a part is mapped by section, every one of its `##` sections appears in some row. A single-file hub has no `## Parts` and uses only `hub:` rows.
- **Coverage**: every part listed under `## Parts` has a row, and so does every `##` section of the hub except `## Parts` and `## Fold map`. The map itself is never folded.
- **Destination cells** are either `drop`, optionally followed by a parenthesised reason, or one or more backticked paths joined by ` and `, each optionally followed by a parenthesised note. `drop` never appears alongside a path.
- **Paths** start with `docs/agents/` and contain no `..`. A path that does not exist yet is allowed, and the fold creates it.
- The generation issue starts the map, enhancement issues refine it, and the fold only carries it out.

### Lifecycle

A pipeline spec follows the lifecycle of the issue it came from. It is a pipeline artifact, not a permanent document.

| Phase | Actor | Effect on `docs/agents/specs/` |
| --- | --- | --- |
| Split | issue split | Creates the generation and fold issues; the hub does not exist yet |
| Generation issue | implementation agent | Creates the hub and parts, and adds the row to this index |
| Enhancement issues | implementation agent | Refine the spec |
| Implementation issues | planning and fix agents | Read the hub as the technical source of truth |
| Fold issue | implementation agent | Writes the durable content into `docs/agents` per the Fold map, removes the spec files, and removes the spec's row from this index |

The fold issue is the one named by `Folded by`, and the fold ends the lifecycle:

- It can run once the hub's `Status` is `Ready` or `Implementing`, never `Drafting`, and only after its `spec_fold_check` preflight passes.
- It writes the destinations from the Fold map first, each section that received content ending with a provenance footer (``> Folded from spec `<hub path>` by #<fold issue>.``).
- It then removes the spec files and this index row, last, in the same PR.
- It never edits closed or historical issues: their pointers keep naming the removed hub, and the footer tells the resolver where the content went.

### Status

A pipeline hub's `Status` uses a fixed vocabulary:

- `Drafting`: at least one enhancement issue is open. The generation issue sets it.
- `Ready`: every enhancement issue is closed, so the implementation issues can be created. The enhancement issue that closes last sets it.
- `Implementing`: the implementation issues exist. The issue that creates them sets it.

Rules:

- There is no final status, because the fold removes the spec.
- Status can move backwards: opening a new enhancement issue moves `Ready` or `Implementing` back to `Drafting`.
- The issue that moves the phase updates the hub's `Status` and the Status column of the spec's row in this index, in the same PR.
- A spec can be folded from `Ready` or `Implementing`, never from `Drafting`.
- The index has no kind column: its Status column holds one of these words for pipeline specs and free text for standalone specs.

## Active specs

| Feature | Status | Spec |
|---|---|---|
| Investment valuation history (epic [#92](https://github.com/darthjee/ward/issues/92)) | Implementing | [specs/investment-valuation-history/specs.md](specs/investment-valuation-history/specs.md) |
| Provider-internal scheduled worker for the reminder sweep ([#435](https://github.com/darthjee/ward/issues/435)) | Implementing | [specs/provider-internal-scheduled-worker-for-the-reminder-sweep/specs.md](specs/provider-internal-scheduled-worker-for-the-reminder-sweep/specs.md) |
| Per-bill reminder choices and custom lead windows ([#433](https://github.com/darthjee/ward/issues/433)) | Ready | [specs/per-bill-reminder-choices/specs.md](specs/per-bill-reminder-choices/specs.md) |

## Completed specs

Features whose definition now lives in the permanent docs, and where.

| Feature | Folded into | Epic | Follow-up epics |
|---|---|---|---|
| In-app notification center delivery of bill reminders (opt-in personal inbox beside the email; #465, #466, #467, #468) | [modules/bank/bills.md](modules/bank/bills.md#reminders), [modules/bank/bills/calendar.md](modules/bank/bills/calendar.md#reminder-eligibility), [modules/bank/ui.md](modules/bank/ui.md#reminder-inbox), [modules/auth.md](modules/auth.md#my-account-bill-reminders), [modules/mail.md](modules/mail.md#bill-reminder-delivery), [backend/routes/bank.md](backend/routes/bank.md#bill-reminders), [architecture/caching.md](architecture/caching.md#bill-reminder-sweep), [deployment.md](deployment.md#bill-reminder-scheduler) | [#434](https://github.com/darthjee/ward/issues/434) | — |
| Recurring / scheduled transfers (monthly / yearly schedules that create linked pairs; #427, #440, #441, #442) | [modules/bank/transfer-schedules.md](modules/bank/transfer-schedules.md), [modules/bank.md](modules/bank.md), [modules/bank/transfers.md](modules/bank/transfers.md#scheduled-transfers), [modules/bank/ui.md](modules/bank/ui.md#scheduled-transfers), [backend/routes/bank/transfer-schedules.md](backend/routes/bank/transfer-schedules.md), [backend/routes/bank/transfers.md](backend/routes/bank/transfers.md#the-transfer-field), [backend/routes/bank.md](backend/routes/bank.md), [deployment.md](deployment.md#scheduled-transfer-scheduler), [environment-variables.md](environment-variables.md), [architecture/caching.md](architecture/caching.md#scheduled-transfers) | [#228](https://github.com/darthjee/ward/issues/228) | [#448](https://github.com/darthjee/ward/issues/448) |
| Bill reminders (opt-in email before an unpaid personal bill is due; #409, #410, #411) | [modules/bank/bills.md](modules/bank/bills.md#reminders), [modules/bank/bills/payments.md](modules/bank/bills/payments.md#payments-and-reminders), [modules/bank/bills/calendar.md](modules/bank/bills/calendar.md#reminder-eligibility), [modules/mail.md](modules/mail.md#bill-reminder-delivery), [backend/routes/bank.md](backend/routes/bank.md#bill-reminders), [modules/auth.md](modules/auth.md#my-account-bill-reminders), [modules/auth/organizations.md](modules/auth/organizations.md#bill-reminders), [deployment.md](deployment.md#bill-reminder-scheduler), [environment-variables.md](environment-variables.md) | [#99](https://github.com/darthjee/ward/issues/99) | [#432](https://github.com/darthjee/ward/issues/432), [#433](https://github.com/darthjee/ward/issues/433), [#434](https://github.com/darthjee/ward/issues/434), [#435](https://github.com/darthjee/ward/issues/435) |
| Per-transaction bill link (derived, read-only source bill or debt of a payment's transactions) | [modules/bank/transactions.md](modules/bank/transactions.md#bill-link), [modules/bank/bills.md](modules/bank/bills.md#transaction-projection), [modules/bank/bills/payments.md](modules/bank/bills/payments.md#transaction-traceability), [modules/bank/ui.md](modules/bank/ui.md#bill-source-marker), [backend/routes/bank/transactions.md](backend/routes/bank/transactions.md#the-bill-field) | [#140](https://github.com/darthjee/ward/issues/140) | — (card statement link [deferred](modules/bank/transactions.md#deferred), no epic created) |
| Linked transfers (same-owner pairs: create, mirrored edit, delete-both, pair lock, link / unlink, bill payments) | [modules/bank/transfers.md](modules/bank/transfers.md), [modules/bank/transactions.md](modules/bank/transactions.md), [modules/bank/reconciliation.md](modules/bank/reconciliation.md), [modules/bank/bills/payments.md](modules/bank/bills/payments.md), [modules/bank/ui/linked-transfers.md](modules/bank/ui/linked-transfers.md), [backend/routes/bank/transfers.md](backend/routes/bank/transfers.md), [architecture/caching.md](architecture/caching.md) | [#86](https://github.com/darthjee/ward/issues/86) | [#228](https://github.com/darthjee/ward/issues/228) |
| Reconciliation (statement checkpoints, cleared transactions and their lock) | [modules/bank/reconciliation.md](modules/bank/reconciliation.md), [modules/bank/transactions.md](modules/bank/transactions.md), [modules/bank/accounts.md](modules/bank/accounts.md), [modules/bank/bills.md](modules/bank/bills.md), [modules/bank/ui/reconciliation.md](modules/bank/ui/reconciliation.md), [backend/routes/bank.md](backend/routes/bank/reconciliations.md) | [#85](https://github.com/darthjee/ward/issues/85) | [#175](https://github.com/darthjee/ward/issues/175), [#176](https://github.com/darthjee/ward/issues/176), [#177](https://github.com/darthjee/ward/issues/177) |
| Organization permission system (`owner` / `admin` / `user` enforced per action) | [modules/auth/organizations.md](modules/auth/organizations.md#roles), [backend/routes/auth.md](backend/routes/auth/organizations.md), [backend/routes/bank.md](backend/routes/bank.md#minimum-role), [modules/bank.md](modules/bank.md), [architecture/frontend/owner-context.md](architecture/frontend/owner-context.md#permissions-organization-roles) | [#81](https://github.com/darthjee/ward/issues/81) | [#82](https://github.com/darthjee/ward/issues/82), [#95](https://github.com/darthjee/ward/issues/95) |
| Split provider: a provider holds N recurring / one-off provider bills | [modules/bank/bills.md](modules/bank/bills.md), [modules/bank/provider-expense.md](modules/bank/provider-expense.md), [modules/bank/ui/providers-and-bills.md](modules/bank/ui/providers-and-bills.md), [backend/routes/bank.md](backend/routes/bank.md), [product.md](product.md) | [#119](https://github.com/darthjee/ward/issues/119) | [#140](https://github.com/darthjee/ward/issues/140), [#141](https://github.com/darthjee/ward/issues/141), [#101](https://github.com/darthjee/ward/issues/101) |
| Deployment (Render backend, SSH-hosted proxy and frontend, tag-driven CircleCI release) | [deployment.md](deployment.md), [environment-variables.md](environment-variables.md) §4 | [#10](https://github.com/darthjee/ward/issues/10) | — |
| Bank module (`bank`: accounts, business expenses, bills) | [modules/bank.md](modules/bank.md) and [modules/bank/](modules/bank/), [backend/routes/bank.md](backend/routes/bank.md), [product.md](product.md) | [#26](https://github.com/darthjee/ward/issues/26) | [#85](https://github.com/darthjee/ward/issues/85), [#86](https://github.com/darthjee/ward/issues/86), [#87](https://github.com/darthjee/ward/issues/87), [#88](https://github.com/darthjee/ward/issues/88), [#89](https://github.com/darthjee/ward/issues/89), [#90](https://github.com/darthjee/ward/issues/90), [#91](https://github.com/darthjee/ward/issues/91), [#92](https://github.com/darthjee/ward/issues/92), [#93](https://github.com/darthjee/ward/issues/93), [#94](https://github.com/darthjee/ward/issues/94), [#95](https://github.com/darthjee/ward/issues/95), [#96](https://github.com/darthjee/ward/issues/96), [#97](https://github.com/darthjee/ward/issues/97), [#98](https://github.com/darthjee/ward/issues/98), [#99](https://github.com/darthjee/ward/issues/99), [#100](https://github.com/darthjee/ward/issues/100), [#101](https://github.com/darthjee/ward/issues/101), [#102](https://github.com/darthjee/ward/issues/102), [#103](https://github.com/darthjee/ward/issues/103), [#104](https://github.com/darthjee/ward/issues/104) |
| Organizations (`auth` module; a dependency of `bank`) | [modules/auth/organizations.md](modules/auth/organizations.md) and [modules/auth.md](modules/auth.md), [backend/routes/auth.md](backend/routes/auth/organizations.md), [product.md](product.md) | [#26](https://github.com/darthjee/ward/issues/26) | [#81](https://github.com/darthjee/ward/issues/81) (folded, see the permission-system row), [#82](https://github.com/darthjee/ward/issues/82), [#83](https://github.com/darthjee/ward/issues/83), [#84](https://github.com/darthjee/ward/issues/84) |
| User approval (optional admin approval of new registrations, plus the session-lookup gate it needs) | [modules/auth/user-approval.md](modules/auth/user-approval.md) | [#1](https://github.com/darthjee/citadel/issues/1) | — |
