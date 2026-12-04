# Split Bank Routes doc

## Problem

`docs/agents/backend/routes/bank.md` is the per-endpoint reference for the `bank` domain, and it is the only routes page that has to describe ten controllers at once: `AccountsController`, `TransactionsController`, `SettingsController`, `AccountantController`, `CalendarController`, `BillsController`, `BillPaymentsController`, `ProviderBillsController`, `ProviderBillPaymentsController` and `ReconciliationsController`. The hub `docs/agents/backend/routes.md` lists three domain pages (`auth`, `admin`, `bank`) and describes `auth` and `admin` in one line each, while `bank` is the one that grew a full per-endpoint reference.

The page mixes three kinds of content whose lifecycles are unrelated:

1. Route shape — per-endpoint tables (method, path, body, success, errors, cache class), DTO field tables and JSON response envelopes. This changes when a route is added, renamed or removed.
2. Business rules — statement locks, the bill validation matrix, check order. These are already documented under `docs/agents/modules/bank/` and are restated here in prose.
3. Cross-cutting rules — the two base paths, the shared request rules and the minimum-role table. These apply to every route at once.

A reader that needs only the shape of `POST <base>/accounts/:accountId/provider-bills.json` has to load the whole page, including rules that belong to other controllers. The page costs more context than the question it answers, and it grows every time any one of the ten controllers changes.

The goal is a pure move: no route text rewritten, no rule dropped.

## Current behaviour (reference)

| Location | Behaviour today |
|---|---|
| [docs/agents/backend/routes/bank.md](https://github.com/darthjee/ward/blob/main/docs/agents/backend/routes/bank.md) | Single page holding the endpoints of all ten bank controllers plus base paths, shared rules, minimum-role table, account response shape, ledger envelope, calendar envelope, reconciliation check order and statement responses |
| [docs/agents/backend/routes.md](https://github.com/darthjee/ward/blob/main/docs/agents/backend/routes.md) | Lists `[Bank](routes/bank.md)` and closes the entry with "Complete: every bank route is listed there" |
| [docs/agents/index.md](https://github.com/darthjee/ward/blob/main/docs/agents/index.md) | The `Routes` block already lists `backend/routes/bank.md` (line 29); no change needed |
| [docs/agents/summary.md](https://github.com/darthjee/ward/blob/main/docs/agents/summary.md) | The `Routes` bullet links `backend/routes/bank.md` without an anchor; stays valid, no change needed |
| `docs/agents/modules/bank/*.md`, `docs/agents/modules/auth/organizations.md` | About 17 inbound links into `routes/bank.md`, most with anchors that move to a part (see [Inbound links](#inbound-links)) |
| [docs/agents/specs.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs.md) | The spec registry links `backend/routes/bank.md#reconciliations` (Reconciliation row), `#minimum-role` (permission-system row) and the bare page (split-provider and bank-module rows) |
| `backend/src/bank/transfers.controller.ts` | An 11th controller, `TransfersController` (`POST <base>/accounts/:accountId/transfers.json`, shipped in #183), exists in code but is not documented in `routes/bank.md`; #187 is scheduled to add it |
| [docs/agents/modules/bank.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank.md) | Links to `../backend/routes/bank.md` and to the `#minimum-role` anchor on it; its `## Routes` section also points there as the route entry point |
| docs/agents/backend/routes/bank.md (internal) | Cross-references its own `#reconciliation-locks-on-existing-routes` anchor from the bill and provider-bill payment sections |
| docs/agents/backend/routes/bank.md (structure) | `## Settings` already exists (between `Reconciliation locks on existing routes` and `Provider bills`); `## Bills and calendar` is one section covering `CalendarController`, `BillsController` and `BillPaymentsController` with a shared intro paragraph and a single route table |

## Proposal

New file layout under `docs/agents/backend/routes/`:

```text
docs/agents/backend/routes/
├── bank.md                 # index: base paths, shared rules, minimum role, settings
├── bank/
│   ├── accounts.md
│   ├── transactions.md
│   ├── accountant.md
│   ├── calendar.md
│   ├── bills.md
│   ├── provider-bills.md
│   └── reconciliations.md
├── auth.md
└── admin.md
```

### Semantics

1. `bank.md` becomes an index. It keeps the intro paragraph listing the ten resident controllers and their service delegation, both base paths (`/bank` and `/orgs/:orgId/bank`), the `## Shared rules` section, the `## Minimum role` section with its heading text unchanged, and the existing `## Settings` section (moved up after `## Minimum role`, content unchanged). It gains a `## Parts` list linking the seven part files.
2. Each part owns exactly one controller, plus the response and DTO material that belongs to it:

| Part | Receives |
|---|---|
| `bank/accounts.md` | `AccountsController`; account response, the account DTO field table, the `debt` / `investment` / `provider_expense` nested objects, `bills_summary` |
| `bank/transactions.md` | `TransactionsController`; transaction DTOs, ledger envelope, pagination rules |
| `bank/accountant.md` | `AccountantController`; charges preview, mark-sent and mark-unsent, the 1000 cap |
| `bank/calendar.md` | `CalendarController`; `calendar.json`, `overdue.json`, calendar envelope and totals |
| `bank/bills.md` | `BillsController` and `BillPaymentsController`; one-off bills, pay / skip / undo, bill history |
| `bank/provider-bills.md` | `ProviderBillsController` and `ProviderBillPaymentsController`; create and update bodies, validation matrix, payment keys, caching notes |
| `bank/reconciliations.md` | `ReconciliationsController`; every statement route, statement response, history envelope, check order, and the `Reconciliation locks on existing routes` section |

3. `SettingsController` gets no part. `settings.json` is the only bank route that reads the resident `BANK_CONFIG` and does not load the lazy `BankModule`, so it is cross-cutting by nature and stays in the index under its own `## Settings` heading, reachable as `bank.md#settings`.
4. `bills.md` and `provider-bills.md` are the two parts that cover two controllers each. The second controller in each pair (`BillPaymentsController`, `ProviderBillPaymentsController`) only pays, skips and undoes occurrences of the bills owned by the first, so splitting the pair would separate a route from the entity it operates on.

### Splitting `## Bills and calendar`

The current section shares one intro paragraph and one route table between three controllers. It is split as follows:

- The two calendar rows (`calendar.json`, `calendar/overdue.json`) and `### Calendar envelope and totals` go to `bank/calendar.md`.
- The intro paragraph, every other row of the table, the paragraph on account-level / one-off compatibility routes, `### Bills`, `### Pay, skip and undo` and `### Bill history` go to `bank/bills.md`. The account-level `accounts/:accountId/occurrences/:dueDate/payment.json` and `accounts/:accountId/bill-payments.json` routes are served by `BillPaymentsController` (`backend/src/bank/bill-payments.controller.ts`), so they belong in `bills.md`, not `accounts.md`.
- `bank/calendar.md` gets a one-line lead naming `CalendarController`/`CalendarService` and linking `bills.md` for the occurrence-generation rules; this is the only new prose the split permits (see Movement rules).
- The route table is split row-wise; each destination keeps the same column header row.

### Part file shape

- Each part's H1 is `# Routes — Bank → <old section title>` (e.g. `# Routes — Bank → Accounts`), followed by a one-line link back to the index (`[Routes — Bank](../bank.md)`) for base paths, shared rules and minimum role.
- The old `##` section body becomes the part's body; its `###` subsections become `##`. Anchors derive from heading text, not level, so subsection anchors (`#debt-object`, `#calendar-envelope-and-totals`, `#reconciliation-caching`, …) keep their names in their new file.
- The old top-level `## Account response` becomes `## Account response` inside `accounts.md`, placed before the routes table as today; `## Reconciliation locks on existing routes` becomes a `##` inside `reconciliations.md`.

### Movement rules

- Pure move. Every table row, JSON block and prose sentence of the current page lands in exactly one destination, unchanged, apart from heading levels required by the new hierarchy, relative-link prefixes and link targets/anchors rewritten for the new layout. The only new prose allowed is: each part's H1 and back-link line, the `calendar.md` one-line lead, the index `## Parts` list, and the entry-link sentences listed below.
- No route is added, removed, renamed or reordered beyond what its destination requires.
- Nothing from `docs/agents/modules/bank/` is merged in, and no prose is deleted here. Pruning the overlap with the module pages is a separate change.
- A section that moves from the top level of the old page into a part shifts down one heading level.

### Anchor policy

- Cross-cutting anchors stay in the index and keep their names: `#shared-rules`, `#minimum-role`, `#settings`.
- Anchors whose content moves travel with it: `#account-response`, `#provider-bills`, `#reconciliation-locks-on-existing-routes` and the rest now live in the part that owns the content.
- A reference from one part to content in another part links to that part plus its anchor, never to the index.
- A reference to cross-cutting content links to `bank.md` plus the anchor.
- No stub or redirect anchors are left in the index for moved content; every inbound link is rewritten instead (see below), so each anchor has exactly one home.

### Inbound links

Rewriting the links into `routes/bank.md` from outside the file set is in scope: it is a link-target change, not a prose change, and it is required by "no link points to a missing anchor". Link text is left as is.

| File | Current target | New target |
|---|---|---|
| `modules/bank/accounts.md:8` | `bank.md#accounts` | `bank/accounts.md` |
| `modules/bank/debt.md:8` | `bank.md#debt-object` | `bank/accounts.md#debt-object` |
| `modules/bank/investment.md:8` | `bank.md#investment-object` | `bank/accounts.md#investment-object` |
| `modules/bank/provider-expense.md:11` | `bank.md#provider-expense-object` | `bank/accounts.md#provider-expense-object` |
| `modules/bank/provider-expense.md:12` | `bank.md#accountant-hand-off` | `bank/accountant.md` |
| `modules/bank/transactions.md:7` | `bank.md#transactions` | `bank/transactions.md` |
| `modules/bank/transactions.md:8` | `bank.md#settings` | unchanged |
| `modules/bank/bills.md:9` | `bank.md#bills-and-calendar` | `bank/bills.md`, plus a second link to `bank/calendar.md` in the same sentence (the only link that gains a target, since its anchor is split in two) |
| `modules/bank/bills.md:10`, `:38` | `bank.md#provider-bills` | `bank/provider-bills.md` |
| `modules/bank/bills.md:230` | `bank.md#calendar-envelope-and-totals` | `bank/calendar.md#calendar-envelope-and-totals` |
| `modules/bank/reconciliation.md:6`, `modules/bank/ui.md:75` | `bank.md#reconciliations` | `bank/reconciliations.md` |
| `modules/bank/reconciliation.md:120`, `:163` | `bank.md#reconciliation-locks-on-existing-routes` | `bank/reconciliations.md#reconciliation-locks-on-existing-routes` |
| `modules/bank/reconciliation.md:258` | `bank.md#reconciliation-caching` | `bank/reconciliations.md#reconciliation-caching` |
| `specs.md:74` | `bank.md#reconciliations` | `bank/reconciliations.md` |
| `modules/auth/organizations.md:71`, `modules/bank.md:96`, `specs.md:75` | `bank.md#minimum-role` | unchanged |
| `modules/auth/organizations.md:194`, `modules/bank.md:30`, `:104`, `summary.md:49`, `specs.md:76`, `:78` | `bank.md` (no anchor) | unchanged |

Line numbers are as of `main` at `f18e3f9`; the implementer re-greps rather than trusting them.

### Entry links

- `docs/agents/backend/routes.md`: the Bank entry keeps pointing at `routes/bank.md` and lists the seven parts beneath it. The sentence "Complete: every bank route is listed there" is replaced by a sentence saying the index holds the cross-cutting rules and each part holds one controller. The hub also gains a convention note: when a domain page is split, it uses `<domain>.md` (index with cross-cutting rules) plus `<domain>/<part>.md` (one part per controller or tightly coupled controller pair). No trigger threshold is set: `auth.md` already covers three controllers in 415 lines and is not split by this issue, so a "split once it covers more than one controller" rule would be broken on day one.
- `docs/agents/index.md`: already lists `backend/routes/bank.md` under `Routes`; unchanged. It does not list the seven parts, so the top-level index does not duplicate the hub.
- `docs/agents/modules/bank.md`: the `#minimum-role` link stays as it is; the `## Routes` section keeps pointing at `../backend/routes/bank.md` and adds the parts a reader of that section is most likely to need (accounts, transactions, bills).

## Expected

- `docs/agents/backend/routes/bank.md` holds no controller-specific endpoint table; it holds base paths, shared rules, minimum role and settings.
- Seven files exist under `docs/agents/backend/routes/bank/`, each named after its controller.
- The set of `(method, path)` pairs extracted from the new file set is identical to the set extracted from the page before the split.
- Each route from the old page appears exactly once in the new set, never twice.
- `docs/agents/index.md` still lists `backend/routes/bank.md` under `Routes` (unchanged).
- Every inbound link listed in [Inbound links](#inbound-links) resolves to its new file and anchor.
- `docs/agents/backend/routes.md` links the index and the seven parts.
- `docs/agents/modules/bank.md` still resolves its `#minimum-role` link.
- No link inside the changed files points to a path or an anchor that does not exist.

## Design decisions

| Decision | Choice | Rationale |
|---|---|---|
| Granularity | One part per controller | The controller is the unit that changes; a one-controller change touches one part |
| Cross-cutting content | Stays in the index | It applies to all ten controllers and is needed before any part, and it preserves `#minimum-role` |
| Path convention | `bank.md` plus `bank/<part>.md` | The same convention the repository already documents for large specs, so no new pattern is introduced |
| `settings.json` | Index section with anchor `#settings` | The only bank route that does not load the lazy module; it belongs with the boot-time rules |
| Moved anchors referenced from module pages | Rewrite each inbound link | Stub anchors in the index would give one anchor two homes and leave dead weight; ~17 one-line link edits are cheap and grep-verifiable |
| Split of `## Bills and calendar` | Calendar rows + envelope → `calendar.md`; everything else → `bills.md` | Follows the per-controller rule; the account-level debt payment routes are `BillPaymentsController` routes |
| Hub split rule | Convention only, no trigger threshold | A controller-count trigger would immediately apply to `auth.md`, which is out of scope |
| Alternatives rejected | Split by domain concept (accounts / bills / reconciliation, ~3 files); keep one page with a table of contents | Concept split still bundles unrelated controllers and grows the same way; a TOC does not reduce the context a reader must load |
| Parts with two controllers | `bills.md` and `provider-bills.md` | The payment controllers operate on the sibling controller's entities; separating them breaks a route from its entity |
| Scope of writing | Pure move, no pruning | Keeps the diff reviewable and the route inventory provable |
| Automated link and anchor check | Separate issue | Recorded here as a follow-up so this issue stays a pure move |
| `TransfersController` (undocumented today) | Not added here; #187 documents it in the new layout | Adding it would be new content and break the pure move. Under the per-controller convention, #187 puts the transfer route in a new `bank/transfers.md` part (linked from the index `## Parts` list and the hub) and the pair-aware `PATCH` / `DELETE` errors in `bank/transactions.md` |

### Edge cases (pinned)

- A cross-cutting section that currently sits between controller sections (shared rules, minimum role) is lifted to the index, never duplicated into parts.
- Bill and provider-bill payment notes that mention reconciliation locks link to `bank/reconciliations.md#reconciliation-locks-on-existing-routes`.
- The note about editing a `payment_generated` transaction stays with `#minimum-role` in the index, since it describes role enforcement rather than a route body.
- `docs/agents/index.md` is not touched; the seven parts are listed in the hub only.
- `#bills-and-calendar` disappears (its section is split in two); its single inbound link in `modules/bank/bills.md` is rewritten to link both `bank/bills.md` and `bank/calendar.md`.
- The `Provider bills` cross-reference inside the bills section (`[Provider bills](#provider-bills)`) becomes `[Provider bills](provider-bills.md)`.
- `Settings` currently sits between reconciliation and provider-bill content; it moves up into the index after `## Minimum role`, unchanged.
- The `## Minimum role` heading keeps its exact text so the anchor `#minimum-role` is preserved.
- The index intro paragraph still says "ten thin resident controllers" and does not name `TransfersController`; it is moved unchanged. Correcting it is #187's job.
- If #187 or #181 (both edit `routes/bank.md`) merge before this issue, their new content is distributed by the same per-controller rule (transfer route → new `bank/transfers.md`, transaction-route changes → `bank/transactions.md`), and the before/after inventory is taken from the page as it stands on the branch base.

## Implementation notes

- Do the move as separate mechanical steps, and record the inventory comparison before treating the change as complete: create the seven parts by moving sections, then rewrite the index.
- Mind the relative-link prefixes: links that pointed outside the file (`../../modules/bank/*.md`) become `../../../modules/bank/*.md` from inside `routes/bank/`.
- The page has no line-count budget today; this issue does not introduce one.
- The route inventory is recorded in the PR description as two lists produced by a grep over `(method, path)` pairs: one against the page before the split, one against the new file set.
- `auth.md` and `admin.md` are not touched by this issue.
- Automated verification of relative links and anchors is a separate issue; until it lands, links are checked by hand against the destinations listed above.

## Testing

Documentation-only change, so verification replaces specs:

1. Inventory before: extract every `(method, path)` pair from `docs/agents/backend/routes/bank.md` and paste the list in the PR description.
2. Inventory after: extract the same thing from the new file set and paste it beneath the first list.
3. Compare the two sorted lists. They must be identical, and no entry may appear twice in the new set.
4. Walk the entry files (`docs/agents/backend/routes.md`, `docs/agents/index.md`, `docs/agents/summary.md`, `docs/agents/modules/bank.md`) and confirm each link opens the intended file and anchor.
5. Run `grep -rn 'routes/bank\.md#' docs/agents --include='*.md' | grep -v 'docs/agents/issues/'`: the only anchors left must be `#shared-rules`, `#minimum-role` and `#settings`.
6. Run `grep -rnE 'routes/bank/[a-z-]+\.md(#[a-z0-9-]+)?' docs/agents` and check by hand that each file exists and each anchor matches a heading in it.
7. Confirm every anchor that another file references still exists at its new location.

## Context

- Issue: [#205](https://github.com/darthjee/ward/issues/205) — "Split Bank Routes doc".
- Affected area: documentation only — `docs/agents/backend/routes/`, the hub `docs/agents/backend/routes.md`, and link targets in `docs/agents/modules/bank.md`, `docs/agents/modules/bank/*.md` and `docs/agents/modules/auth/organizations.md`.
- Reference docs read for this spec: `AGENTS.md` (documentation table, and the index plus parts convention for large specs), `docs/agents/index.md`, `docs/agents/backend/routes.md`, `docs/agents/modules/bank.md`, `docs/agents/backend/routes/bank.md`.
- Follow-up: a separate issue for automated verification of relative links and `#anchors` across `docs/agents/`.
- Related: #187 (fold linked-transfer specs into the permanent docs) must target the split layout if this issue lands first: the transfer route goes in `docs/agents/backend/routes/bank/transfers.md`, and the pair-aware transaction errors go in `bank/transactions.md`. A comment on #187 records this.
