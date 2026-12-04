# Remove old issue references: bank bills and money flow docs

## Problem

Five pages describe how money is scheduled and recorded in the bank module: `bills.md` for the bill model, `provider-expense.md` for provider charges and the accountant hand-off, `debt.md` and `investment.md` for those two account types, and `backend/routes/bank.md` for the route contract. Together they carry 33 issue links plus plain `#N` text.

The distribution of those links is the opposite of the ledger sub-issue. Twenty-six of the 33 point at issues that are still open and describe capabilities the module does not have yet: linked transfers, categories, receipts, calendar variants, automatic import, valuation history, per-transaction bill links. Those are the bank module's roadmap, and they belong in the docs exactly where they are. Only seven links are history.

The history that does exist is concentrated in four places. The `bills.md` Scope section narrates a reversed decision. `debt.md` and `investment.md` each close a rule with a bare issue number. `backend/routes/bank.md` carries the same number three times, twice inside a section whose only purpose is to list routes that no longer exist. And four files end with a section comparing the built module against a spec folder that was deleted.

`docs/agents/` is read by AI agents implementing the next issue. Those agents need the current state of the system, not the sequence of pull requests that produced it. A page that says "the schedule columns were dropped by #125" tells the reader that something changed and leaves them to work out what the current state is; a page that simply documents the current columns does not.

This sub-issue is part of the epic in #192. It is the last of the bank sub-issues, so it also owns the coherence check across the whole bank module, and it is the only one that has to repair a cross-page anchor broken by its own deletions.

## Current behaviour (reference)

Verified on 2026-12-03 against `main`, with the state of every cited issue read from the GitHub API, and checked again after the ledger sub-issue (#197) merged.

| Location | Behaviour today |
|---|---|
| [docs/agents/modules/bank/bills.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills.md), Scope | "[#119](https://github.com/darthjee/ward/issues/119) reversed the earlier "no standalone recurring bills" decision only in that a provider may now hold several recurring bills." #119 closed. History with a live rule inside it |
| [docs/agents/modules/bank/bills.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills.md), Scope, deferred paragraph | *Automatic bill import* ([#103](https://github.com/darthjee/ward/issues/103)), *Projected balance* ([#104](https://github.com/darthjee/ward/issues/104)), *Credit card accounts* ([#91](https://github.com/darthjee/ward/issues/91)), categories ([#89](https://github.com/darthjee/ward/issues/89)), receipts ([#96](https://github.com/darthjee/ward/issues/96)). All open, exempt |
| [docs/agents/modules/bank/bills.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills.md), no per-bill archiving | "*Archive an individual provider bill* epic ([#141](https://github.com/darthjee/ward/issues/141))". Open, exempt |
| [docs/agents/modules/bank/bills.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills.md), schedule columns | "schedule columns were dropped by [#125](https://github.com/darthjee/ward/issues/125)". #125 closed |
| [docs/agents/modules/bank/bills.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills.md), business-day date | "*Business-day calendar for bills* epic ([#100](https://github.com/darthjee/ward/issues/100))". Open, exempt |
| [docs/agents/modules/bank/bills.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills.md), linked operation | "*Linked transfers* epic ([#86](https://github.com/darthjee/ward/issues/86))". Open, exempt |
| [docs/agents/modules/bank/bills.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills.md), cross-owner view | "*Combined calendar across owners* epic ([#101](https://github.com/darthjee/ward/issues/101))". Open, exempt |
| [docs/agents/modules/bank/bills.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills.md), lazy listeners | "*Cross-module calendar* epic ([#98](https://github.com/darthjee/ward/issues/98))" and "*Bill reminders / notifications* epic ([#99](https://github.com/darthjee/ward/issues/99))". Both open, exempt |
| [docs/agents/modules/bank/bills.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills.md), `## Deferred` | Eleven rows: #86, #140, #141, #88, #98, #99, #100, #101, #102, #103, #104. All open, exempt |
| [docs/agents/modules/bank/bills.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills.md), `## Differences from the original spec` | One of its bullets carries "([#56](https://github.com/darthjee/ward/issues/56))" and another carries "([#119](https://github.com/darthjee/ward/issues/119))". #56 and #119 closed. The section as a whole compares against a deleted spec |
| [docs/agents/modules/bank/provider-expense.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/provider-expense.md), refunds | "([#89](https://github.com/darthjee/ward/issues/89)) can mark a refund". Open, exempt |
| [docs/agents/modules/bank/provider-expense.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/provider-expense.md), receipts | "*Receipts / attachments* epic ([#96](https://github.com/darthjee/ward/issues/96))" and "*PDF accountant export* epic ([#97](https://github.com/darthjee/ward/issues/97))". Both open, exempt |
| [docs/agents/modules/bank/provider-expense.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/provider-expense.md), bill link | "*Per-transaction bill link* epic ([#140](https://github.com/darthjee/ward/issues/140))". Open, exempt |
| [docs/agents/modules/bank/provider-expense.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/provider-expense.md), `## Deferred` | Five rows: #96, #97, #89, #86, #140. All open, exempt |
| [docs/agents/modules/bank/provider-expense.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/provider-expense.md), `## Differences from the original spec` | One bullet about the mark timestamp. No issue link, but it compares against a deleted spec |
| [docs/agents/modules/bank/debt.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/debt.md), rate rules | "([#50](https://github.com/darthjee/ward/issues/50))". #50 closed |
| [docs/agents/modules/bank/debt.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/debt.md), linking instalments | "*Linked transfers* epic ([#86](https://github.com/darthjee/ward/issues/86))". Open, exempt |
| [docs/agents/modules/bank/debt.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/debt.md), credit cards | "*Credit card accounts* epic ([#91](https://github.com/darthjee/ward/issues/91))". Open, exempt |
| [docs/agents/modules/bank/debt.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/debt.md), `## Deferred` | Four rows: #91, #86, #89, #88. All open, exempt |
| [docs/agents/modules/bank/debt.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/debt.md), `## Differences from the original spec` | Second bullet ends "were decided during implementation (#50) and are recorded above". #50 closed, plain `#N`. First bullet links to `bills.md#differences-from-the-original-spec` |
| [docs/agents/modules/bank/investment.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/investment.md), linking transactions | "*Linked transfers* epic ([#86](https://github.com/darthjee/ward/issues/86))". Open, exempt |
| [docs/agents/modules/bank/investment.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/investment.md), yield pair | "([#52](https://github.com/darthjee/ward/issues/52))". #52 closed |
| [docs/agents/modules/bank/investment.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/investment.md), valuation table | "*Investment valuation history* epic ([#92](https://github.com/darthjee/ward/issues/92))". Open, exempt |
| [docs/agents/modules/bank/investment.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/investment.md), `## Deferred` | Three rows: #92, #86, #88. All open, exempt |
| [docs/agents/modules/bank/investment.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/investment.md), `## Differences from the original spec` | Opens "None beyond the details decided during implementation (#52), recorded above". #52 closed, plain `#N` |
| [docs/agents/backend/routes/bank.md](https://github.com/darthjee/ward/blob/main/docs/agents/backend/routes/bank.md), `bills_summary` field | "(list only, [#133](https://github.com/darthjee/ward/issues/133))". #133 closed |
| [docs/agents/backend/routes/bank.md](https://github.com/darthjee/ward/blob/main/docs/agents/backend/routes/bank.md), provider payload | "Since [#125](https://github.com/darthjee/ward/issues/125) the provider carries no schedule: the former schedule keys ... are absent." #125 closed |
| [docs/agents/backend/routes/bank.md](https://github.com/darthjee/ward/blob/main/docs/agents/backend/routes/bank.md), calendar kinds | "`provider_bill` was named `provider` until [#125](https://github.com/darthjee/ward/issues/125)". #125 closed |
| [docs/agents/modules/bank/bills.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills.md), `## Validation`, path ids | "(providers use the per-bill routes since #125, and get the same uniform 404 here)". #125 closed, plain `#N` |
| [docs/agents/modules/bank/provider-expense.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/provider-expense.md), nested body rule | "any other key (including a former schedule field such as `due_day`) → `400`". History wording ("former") on a live rule |
| [docs/agents/modules/bank/provider-expense.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/provider-expense.md), `## Differences from the original spec`, second bullet | "The **CSV** uses CRLF line endings (the spec didn't say)." Already stated in the CSV format description above, so nothing to relocate |
| [docs/agents/backend/routes/bank.md](https://github.com/darthjee/ward/blob/main/docs/agents/backend/routes/bank.md), `provider_expense` 400 rule | "unknown fields inside it (**including any former schedule field**, e.g. `provider_expense.due_day`)". History wording ("former") on a live rule |
| [docs/agents/backend/routes/bank.md](https://github.com/darthjee/ward/blob/main/docs/agents/backend/routes/bank.md), account-level payment routes | "serve **debt accounts only** since #125". #125 closed, plain `#N` |
| [docs/agents/backend/routes/bank.md](https://github.com/darthjee/ward/blob/main/docs/agents/backend/routes/bank.md), `:dueDate` rule | "a non-debt account (providers included since #125) → `404`". #125 closed, plain `#N` |
| [docs/agents/backend/routes/bank.md](https://github.com/darthjee/ward/blob/main/docs/agents/backend/routes/bank.md), `### Removed routes` | Whole section exists to record what "[#125](https://github.com/darthjee/ward/issues/125) removed the provider-level schedule" deleted: account-level provider aliases for pay / undo / history |

Link inventory, verified per issue:

| File | Links | Attribution (in scope) | Open planned work (exempt) |
|---|---|---|---|
| `bills.md` | 17 | #119, #125, #56 -> 3 | #86, #88, #89, #91, #96, #98, #99, #100, #101, #102, #103, #104, #140, #141 -> 14 |
| `provider-expense.md` | 5 | none -> 0 | #86, #89, #96, #97, #140 -> 5 |
| `debt.md` | 5 | #50 -> 1 | #86, #88, #89, #91 -> 4 |
| `investment.md` | 4 | #52 -> 1 | #86, #88, #92 -> 3 |
| `backend/routes/bank.md` | 2 | #125, #133 -> 2 | none |
| total | 33 | 7 | 26 |

The table counts linked references only. On top of these, the files carry plain-text history the table does not count: `#125` three times (`bills.md` validation, and twice in `routes/bank.md`), `#56` once and `#50`/`#52` once each inside the comparison sections, and the word "former" on two live 400 rules. All of them are in scope.

## Proposal

Five files. Four lose a section and a number; one loses a section that has no numbers in it at all.

### bills.md

The reversal sentence becomes a present-tense statement about capacity. The section it lives in already describes the hybrid model, so the sentence adds the one fact the history was carrying and drops the history.

```text
Before
  [#119] reversed the earlier "no standalone recurring bills" decision only in that a provider
  may now hold several recurring bills.

After
  A provider may hold several recurring bills.
```

The `## Differences from the original spec` section is deleted in full. Its #56 and #119 links go with it.

The `## Validation` path-id rule loses its history clause:

```text
Before
  a path account that is not a debt → 404 (providers use the per-bill routes since #125, and
  get the same uniform 404 here).

After
  a path account that is not a debt → 404 (providers use the per-bill routes, and get the same
  uniform 404 here).
```

The `## Deferred` list keeps all eleven rows and the prose deferred notes keep all their links.

### provider-expense.md

The `## Differences from the original spec` section is deleted, but its single bullet states a behaviour that appears nowhere else in the file. That statement moves into the section that describes the mark itself, in the present tense and without the comparison framing.

```text
Before (in ## Differences from the original spec)
  The **mark timestamp** is truncated to whole seconds, as stored by the `DATETIME` column, so
  the reply matches what is read back later.

After (in the mark description, above)
  The **mark timestamp** is truncated to whole seconds, as stored by the `DATETIME` column, so
  the reply matches what is read back later.
```

The section's second bullet, CRLF line endings for the CSV, is already stated in the CSV format description, so it leaves with the section and nothing moves.

The nested-body rule drops "former":

```text
Before
  any other key (including a former schedule field such as `due_day`) → `400`.

After
  any other key (including a schedule field such as `due_day`) → `400`.
```

This file has no issue link to remove. Its five links are all open epics and stay untouched.

### debt.md

The `#50` marker is removed from the rate rule that carries it, and the `## Differences from the original spec` section is deleted.

That section's second bullet ends "were decided during implementation (#50) and are recorded above" - the pointer to where the rules live is a dangling reference once the section is gone, and the rules themselves are stated above, so the bullet leaves with the section.

The first bullet of that section links to `bills.md#differences-from-the-original-spec`. Deleting that anchor in `bills.md` breaks it. The bullet is deleted with the section, which resolves the break at its source; the inbound check below confirms no other page points at either anchor.

### investment.md

The `#52` marker is removed from the yield-pair rule.

The `## Differences from the original spec` section is deleted. It opens "None beyond the details decided during implementation (#52), recorded above" and then names the facts it means - the merged-state paired rule, the `maturity_date` and `liquidity_days` ranges, the rate formatting - all of which are documented earlier in the same file. Nothing is lost.

### backend/routes/bank.md

Six edits and one deletion.

```text
Before
  - **`bills_summary`** (list only, [#133]) - every `provider_expense` row of
    `GET <base>/accounts.json` (active and archived) carries a top-level field:

After
  - **`bills_summary`** (list only) - every `provider_expense` row of
    `GET <base>/accounts.json` (active and archived) carries a top-level field:
```

```text
Before
  Loaded with one query per type on the list (no N+1). Since [#125] the provider carries no
  schedule: the former schedule keys (`expected_amount`, `charge_frequency`, `due_day`,
  `due_month`, `bills_from`, `show_in_calendar`, `paying_account`) are **absent**.

After
  Loaded with one query per type on the list (no N+1). The provider carries no schedule, and
  none of `expected_amount`, `charge_frequency`, `due_day`, `due_month`, `bills_from`,
  `show_in_calendar` or `paying_account` appears in its payload.
```

```text
Before
  `provider_bill` was named `provider` until [#125].

After
  (no clause; the value `provider_bill` stays as the documented value)
```

```text
Before
  - **`400`** — `provider_expense: null`, unknown fields inside it (**including any former
    schedule field**, e.g. `provider_expense.due_day`), ...

After
  - **`400`** — `provider_expense: null`, unknown fields inside it (**including any schedule
    field**, e.g. `provider_expense.due_day`), ...
```

```text
Before
  The account-level `occurrences/:dueDate/payment.json` and `bill-payments.json` routes serve
  **debt accounts only** since #125: a `provider_expense` account answers ...

After
  The account-level `occurrences/:dueDate/payment.json` and `bill-payments.json` routes serve
  **debt accounts only**: a `provider_expense` account answers ...
```

```text
Before
  route, a non-debt account (providers included since #125) → `404`.

After
  route, a non-debt account (providers included) → `404`.
```

The `### Removed routes` section is deleted in full, including its `#125` heading reference. Its live facts already appear elsewhere in the file: the account-level routes serving debts only, the `400` on schedule keys, and `bills.json` / `bills/:id/payment.json` remaining as the one-off projection.

### Semantics

1. A section that documents routes which no longer exist is deleted. It describes an absence, and an absence is only meaningful to someone who remembers the previous contract.
2. A section comparing the module with a spec folder that was deleted is deleted whole. This is the fourth sub-issue to apply the rule; the same four files in the bank module get the same treatment.
3. A fact that exists only inside a deleted section is relocated before the deletion. In `provider-expense.md` the mark-timestamp behaviour is such a fact, and in `investment.md` the section itself says the facts are recorded above, so nothing moves there.
4. A reversal is restated as a capacity. "X reversed the decision so that a provider may now hold several recurring bills" becomes "A provider may hold several recurring bills".
5. A "since #N" that introduces a description of the current payload is rewritten as a direct statement of the payload, with the removed keys listed rather than named as "former".
6. A rename clause is dropped and the current value is kept. `provider_bill` stays documented; the fact it was once `provider` does not.
7. A bare issue marker closing a rule is removed and the rule stays. This covers `#50` in `debt.md`, `#52` in `investment.md` and `#133` in `routes/bank.md`. A "since #N" clause inside a live rule is dropped the same way and the rule stays, which covers `#125` in `bills.md` validation and twice in `routes/bank.md`.8. A deferred note is untouched, in prose and in every `## Deferred` list. Twenty-six links and every one of them survives.
9. A cross-page anchor broken by a deletion is repaired in the same PR. `debt.md` links to the section deleted from `bills.md`; both change here.
10. A deletion that removes a link which would otherwise be exempt is decided by the section, not by the link. No such case exists in these five files.
11. The word "former" on a live rule is dropped and the rule is stated directly. Schedule keys on `provider_expense` answer `400` because they are not accepted keys, not because they used to exist.

### Scope boundary

| Kind | Example | In scope |
|---|---|---|
| A. Prose history (full URLs and plain `#N` text) | "reversed the earlier decision", "were dropped by #125", "was named `provider` until #125", "decided during implementation (#52)" | Yes |
| B. Required traceability | The *Folded into*, *Epic* and *Follow-up epics* columns of `docs/agents/specs.md` | No, and none of these five files has such a column |
| C. Structural path | `docs/agents/issues/<issue_id>_<issue_name>.md` and `docs/agents/plans/<issue_id>_<topic>/` | No |
| D. Open planned work or a real known gap | a deferred concern whose issue is still open | No: kept, stated in one line with its link |

Links to issues or pull requests in other repositories follow the same rules. None of these five files contains one. Links to external documentation, source files and other pages of this repo are kept, except when they sit inside a section that is deleted whole.

### Rewriting rules applied to these files

1. State the rule or behaviour in the present tense.
2. Keep the technical content the reference was carrying.
3. Delete sentences that exist only to attribute or date a change.
4. Never invent a rationale the current text does not contain. If a sentence had no content beyond the reference, delete it.
5. Removing only the URL or number is not enough: no dangling sentence may remain.

## Expected

- No file in this sub-issue contains a sentence that exists only to attribute a change to an issue or pull request.
- `bills.md`, `provider-expense.md`, `debt.md` and `investment.md` have no `## Differences from the original spec` section.
- `backend/routes/bank.md` has no `### Removed routes` section.
- `bills.md` still states that a provider may hold several recurring bills, and still contains all eleven rows of `## Deferred` with their links.
- `provider-expense.md` still states that the mark timestamp is truncated to whole seconds, so the reply matches what is read back later.
- `debt.md` still states the paired-rule and currency-rescale behaviour on PATCH, and still contains its four deferred rows.
- `investment.md` still states the merged-state paired rule, the `maturity_date` and `liquidity_days` ranges and the rate formatting.
- `backend/routes/bank.md` still documents the `bills_summary` field, still states that the provider carries no schedule and lists the absent keys, and still documents `provider_bill` as the calendar kind.
- No plain `#N` issue reference and no "former" remains in the five files. The rules that carried them still state that providers get the uniform `404` on the account-level debt routes and that schedule keys on `provider_expense` answer `400`.
- No page links to `bills.md#differences-from-the-original-spec` or to any other deleted heading.
- Every remaining issue link in the five files resolves to an open issue that describes work not yet done.
- The bank description remains coherent across all bank pages, including the four pages owned by the ledger sub-issue.

## Design decisions

| Decision | Choice | Rationale |
|---|---|---|
| The four `## Differences from the original spec` sections | Deleted whole | No spec folder remains to compare with. Same rule already applied to the auth docs and the ledger docs |
| The single bullet in `provider-expense.md` | Relocated to the mark description, then the section deleted | It states current behaviour that appears nowhere else in the file. Deleting it would lose a fact about the API response |
| The `investment.md` section | Deleted without relocation | Its own text says the facts are "recorded above". The facts are already in the file |
| The `debt.md` first bullet | Deleted with the section | It is a pointer to the deleted anchor. The behaviour it points at is documented in the section it points from |
| `### Removed routes` | Deleted whole | It documents routes that do not exist. A reader of the current contract gains nothing from knowing an old contract had more |
| The `#119` reversal | Restated as a capacity | The rule survives - a provider holds several recurring bills - and only the narrative of the reversal leaves |
| The "former schedule keys" list | Rewritten as a direct list of absent keys | The current payload is what matters. Naming them "former" only makes sense against a document that had them |
| The `provider` to `provider_bill` rename | Clause dropped, current value kept | The rename is history. The value is the contract |
| Deferred notes in prose and in lists | Untouched, in all five files | Chosen for the epic. Twenty-six links describe real missing capability |
| The broken cross-page anchor | Repaired in this sub-issue | `debt.md` links into a section `bills.md` loses here. Both files are in scope, so the break is fixed at the source |
| Enforcement | Manual review checklist only | No CI gate was chosen for the epic. The checklist below is the gate |

### Edge cases (pinned)

- A section whose only bullet states a live fact is not deleted until the fact is relocated. `provider-expense.md` is the case; a mechanical section delete would silently drop a response-format rule.
- A section whose own text says the content is recorded elsewhere can be deleted without relocation. `investment.md` is the case.
- A bullet that points at a section being deleted in another file is deleted here, and the anchor check confirms nothing else depends on it.
- A bare issue number at the end of a rule is removed together with its parentheses, so no empty "()" and no trailing space remains.
- A "since #N" opening a sentence that then describes the payload becomes a plain description. The keys it listed stay listed, and the word "former" goes, because there is no longer a former state documented.
- A rename clause is dropped entirely; the current value is not annotated with its history.
- A deferred row for an issue that has since closed is not addressed by this sub-issue. If a row's issue closed between this document and the PR, that is a separate content correction; removing the history must not silently retire a roadmap item.
- A link inside a `## Deferred` list is never removed by a search-and-delete pass, even if the same issue also appears in prose. Both copies stay and both keep their link.
- A cross-page anchor such as `bills.md#differences-from-the-original-spec` is checked before deleting either side. Deleting only one side leaves a broken link.

## Implementation notes

- Documentation only. No source file, test, migration or configuration change.
- `AGENTS.md` is not edited, so its `_Last updated: YYYY-MM-DD_` line does not need a bump. If a later revision touches `AGENTS.md`, the bump becomes mandatory under `contributing.md`.
- The PR body does not need an "Environment Variables & Settings" section: no variable or setting changes.
- Prefer separate commits for pure deletions and for rewrites, per `contributing.md`. A workable split: one commit per file for the section deletions, and separate commits for the three rewrites - the `bills.md` capacity sentence, the `routes/bank.md` payload paragraph and the `provider-expense.md` relocation.
- This sub-issue is the last of the bank group. Before opening the PR, read `bank.md`, `accounts.md`, `transactions.md`, `reconciliation.md` and `ui.md` as well, even though they belong to the ledger sub-issue, and confirm no statement there depends on a heading deleted here.
- The reviewer's main risk is the opposite of the ledger sub-issue. Here the danger is not over-deletion of deferred work, which is easy to spot because `## Deferred` is a visible list, but under-deletion: a `#125` left inside a payload description reads as a normal reference and survives a casual review. The scan in the checklist exists for that.
- The `provider-expense.md` relocation must land in the same commit as the section deletion, so the file is never in a state where the fact is absent.
- `bills.md` was read in excerpts. Before deleting its comparison section, read the whole file and confirm no bullet in it states a fact absent from the rest of the page. The same applies to `debt.md`. The `investment.md` section is safe by its own wording.
- The linked-transfers work (#182 through #187) is recent and its sub-issues are still open. Confirm that no open link in these five files closed between the writing of this document and the PR, particularly #86, which appears in all four module pages.
- The `#192` epic and its other sub-issues are out of scope. `product.md`, `deployment.md`, `specs.md`, the auth pages, `bank.md`, `bank/accounts.md`, `bank/transactions.md`, `bank/reconciliation.md` and `bank/ui.md` belong to the sub-issues that own them, except for the coherence check described above.
- The PR must state which links were removed and, for each removed sentence, that its content was preserved in the page or was empty. Two removals were not empty: the provider capacity in `bills.md` and the mark timestamp in `provider-expense.md`. Both are preserved.

## Testing

No automated tests exist for documentation content and none is added by this sub-issue. Verification is a manual checklist, applied to the PR:

1. Scan the five files for `github.com/darthjee/(ward|citadel|kerghan)/(issues|pull)/` and confirm every remaining hit resolves to an open issue.
2. Scan the five files for plain `#N` and confirm zero hits.
3. Scan the five files for `Differences from the original spec` and confirm zero hits.
4. Scan `backend/routes/bank.md` for `Removed routes` and confirm zero hits.
5. Scan the five files case-insensitively for `since #` and `until #`, and `backend/routes/bank.md` for `until [`, and confirm zero hits. A plain "until" that describes current behaviour, such as "until a schedule is set", stays.
6. Scan the five files for the words `reversed`, `was named`, `former` and `decided during implementation` and confirm zero hits.
7. Confirm `bills.md` still contains its `## Deferred` section with eleven rows and every link intact.
8. Confirm `provider-expense.md` still contains its `## Deferred` section with five rows, that it still contains no issue link, and that the mark-timestamp statement is present somewhere in the file.
9. Confirm `debt.md` still contains its four deferred rows and that the paired-rule and currency-rescale behaviour is still described.
10. Confirm `investment.md` still contains its three deferred rows, the merged-state paired rule, the `maturity_date` and `liquidity_days` ranges and the rate formatting.
11. Confirm `backend/routes/bank.md` still documents `bills_summary`, still lists the seven absent provider keys, and still documents `provider_bill` as an `OccurrenceKind` value.
12. Search the whole repository for anchor links into `differences-from-the-original-spec` and confirm zero hits.
13. Read each modified page top to bottom for dangling references such as "as mentioned above", "see the issue", "the former" or "until now".
14. Diff the links before and after on each file: every removed link must be class A or sit in a deleted section, and no non-issue link may be lost.
15. Read `bank.md`, `accounts.md`, `transactions.md`, `reconciliation.md` and `ui.md` and confirm none depends on a heading removed here.
16. Confirm headings, tables and lists render correctly in the GitHub preview.

## Context

Origin: sub-issue of the epic in [issue #192](https://github.com/darthjee/ward/issues/192), opened as [issue #198](https://github.com/darthjee/ward/issues/198) with the comment "Spawned from #192". Responsible agent: `architect`. Carries the labels `Bug`, `Documentation` and `Spawned`. Last of the five sub-issues spawned by the epic, and the only one that closes a cross-page anchor break.

Affected surface: `docs/agents/modules/bank/bills.md`, `docs/agents/modules/bank/provider-expense.md`, `docs/agents/modules/bank/debt.md`, `docs/agents/modules/bank/investment.md` and `docs/agents/backend/routes/bank.md`.

Reference documents read for this sub-issue:

- [AGENTS.md](https://github.com/darthjee/ward/blob/main/AGENTS.md), which defines the structural path convention (class C), lists the bank module in the module table and requires all documentation in English.
- [docs/agents/contributing.md](https://github.com/darthjee/ward/blob/main/docs/agents/contributing.md), which sets commit granularity, the PR description requirements, the `AGENTS.md` last-updated rule and the instruction to keep each module's page in sync with what is built.
- [docs/agents/specs.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs.md), whose *Completed specs* rows for the bank module and the split-provider feature establish that #119, #124, #125 and #126 were the split-provider fold-time issues and that the provider-bills capability was deferred and later built. This is what separates the history in `bills.md` from its roadmap, and it is also where the class B exemption comes from.
- The state of every cited issue, read from the GitHub API on 2026-12-03. Closed: #50, #52, #56, #119, #125, #133. Open: #86, #88, #89, #91, #92, #96, #97, #98, #99, #100, #101, #102, #103, #104, #140, #141. This split is the single most important input to this sub-issue, and it is why only seven of 33 links are in scope.

