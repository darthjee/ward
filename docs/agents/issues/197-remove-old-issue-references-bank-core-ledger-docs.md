# Remove old issue references: bank core ledger docs

## Problem

Five pages describe the bank module: the overview `bank.md`, and the `accounts.md`, `transactions.md`, `reconciliation.md` and `ui.md` sub-pages. Together they reference 44 issues by link (counted once per file) plus some plain `#N` text. About half of those references are history.

The `bank.md` opening is the clearest case. It presents itself with the construction schedule of the module: the epic that decided it, six backend issues, six frontend issues and one calendar issue marked "still open". A reader arriving at the bank overview today learns who built accounts, in which order, and which half landed first, while the facts they need - bank data is owner-scoped, accounts have types, the ledger is per account - sit underneath that schedule.

`reconciliation.md` opens the same way, with the epic, the five build issues and the issue that folded the specs. `bank.md`, `accounts.md`, `transactions.md` and `ui.md` each end with a section comparing the built module against a spec folder that no longer exists.

`docs/agents/` is read by AI agents implementing the next issue. Those agents need the current state of the system, not the sequence of pull requests that produced it. The volume here also creates a maintenance problem: the `bank.md` opening states that `#77` is "still open", and `#77` is closed with `state_reason: completed`. A history block that has already gone stale is a claim about the past that is now also wrong.

This sub-issue is part of the epic in #192. Its distinguishing problem is proportion. Twenty-one of the 44 references are attribution and must go; the other twenty-three point at issues that are still open. Deleting by pattern instead of by class would gut the deferred-work documentation of the largest module in the repo.

## Current behaviour (reference)

Verified on 2026-12-03 against `main`, with the state of every cited issue read from the GitHub API.

| Location | Behaviour today |
|---|---|
| [docs/agents/modules/bank.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank.md), opening | "Built by Epic [#26](https://github.com/darthjee/ward/issues/26): backend [#48](https://github.com/darthjee/ward/issues/48), [#50](https://github.com/darthjee/ward/issues/50), [#52](https://github.com/darthjee/ward/issues/52), [#54](https://github.com/darthjee/ward/issues/54), [#71](https://github.com/darthjee/ward/issues/71), [#56](https://github.com/darthjee/ward/issues/56); frontend [#49](https://github.com/darthjee/ward/issues/49), [#51](https://github.com/darthjee/ward/issues/51), [#53](https://github.com/darthjee/ward/issues/53), [#55](https://github.com/darthjee/ward/issues/55), [#57](https://github.com/darthjee/ward/issues/57) and [#77](https://github.com/darthjee/ward/issues/77) (Calendar views, still open)." All thirteen are closed. The "still open" note is false |
| [docs/agents/modules/bank.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank.md), opening | "Provider bills (a provider holding N recurring / one-off bills) came with Epic [#119](https://github.com/darthjee/ward/issues/119)." #119 is closed |
| [docs/agents/modules/bank.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank.md), deferred note | "Deferred: moving an account between owners ([#93](https://github.com/darthjee/ward/issues/93)) and sharing a personal record with an organization ([#94](https://github.com/darthjee/ward/issues/94))." Both open. Exempt |
| [docs/agents/modules/bank/accounts.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/accounts.md), account-number rule | A statement about response masking dated by "([#11](https://github.com/darthjee/ward/issues/11))". #11 is closed |
| [docs/agents/modules/bank/accounts.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/accounts.md), no-authorship rule | "Recording who created or changed a record is the *Authorship / audit trail* epic ([#95](https://github.com/darthjee/ward/issues/95))." #95 open. Exempt |
| [docs/agents/modules/bank/accounts.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/accounts.md), deferred list | Lists #95, [#177](https://github.com/darthjee/ward/issues/177) and [#93](https://github.com/darthjee/ward/issues/93). All open. Exempt |
| [docs/agents/modules/bank/accounts.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/accounts.md), `## Differences from the original spec` | Compares the built module with a spec folder that no longer exists. No issue link |
| [docs/agents/modules/bank.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank.md), `## Differences from the original spec` | Same kind of section, ending in a pointer to the sections of the concern pages. No issue link |
| [docs/agents/modules/bank/transactions.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/transactions.md), ledger filters | "Filtering the ledger by date or text is the *Ledger filters* epic ([#90](https://github.com/darthjee/ward/issues/90))." Open, exempt |
| [docs/agents/modules/bank/transactions.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/transactions.md), balance | "A current vs projected balance is the *Projected balance* epic ([#104](https://github.com/darthjee/ward/issues/104))." Open, exempt |
| [docs/agents/modules/bank/transactions.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/transactions.md), deferred paragraph | Names *Linked transfers* ([#86](https://github.com/darthjee/ward/issues/86)), *Counterparty / payee* ([#87](https://github.com/darthjee/ward/issues/87)) and *Receipts / attachments* ([#96](https://github.com/darthjee/ward/issues/96)). All open, exempt |
| [docs/agents/modules/bank/transactions.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/transactions.md), currency | A statement about currency handling closed by "([#88](https://github.com/darthjee/ward/issues/88))". Open, exempt |
| [docs/agents/modules/bank/transactions.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/transactions.md), categories | "Categorising transactions ... is the *Transaction categories* epic ([#89](https://github.com/darthjee/ward/issues/89))." Open, exempt |
| [docs/agents/modules/bank/transactions.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/transactions.md), `## Deferred` | Lists #175, #86, #87, #88, #89 and #104. All open, exempt |
| [docs/agents/modules/bank/transactions.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/transactions.md), `## Differences from the original spec` | Two of its four bullets carry "([#71](https://github.com/darthjee/ward/issues/71))" twice. #71 is closed. The section as a whole compares against a deleted spec |
| [docs/agents/modules/bank/reconciliation.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/reconciliation.md), opening | "Epic [#85](https://github.com/darthjee/ward/issues/85), built by #164 to #168 and folded into these docs by #157." All closed; only #85 is a link |
| [docs/agents/modules/bank/reconciliation.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/reconciliation.md), `## Deferred` | "Recorded here with the follow-up epics created at fold time (#157):" #157 is closed plain text. The linked epics #175, #176, #177, #95, #86 and #88 are all open |
| [docs/agents/modules/bank/reconciliation.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/reconciliation.md), `## Alternatives considered` | "rejected for this epic" dates a decision |
| [docs/agents/modules/bank/ui.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/ui.md), form reuse | A statement about a shared modal/alert/schedule component closed by "([#55](https://github.com/darthjee/ward/issues/55))". #55 is closed |
| [docs/agents/modules/bank/ui.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/ui.md), provider accounts | "A provider holds N [provider bills](bills.md#provider-bills) (epic [#119](https://github.com/darthjee/ward/issues/119))." #119 closed |
| [docs/agents/modules/bank/ui.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/ui.md), calendar | "The Calendar lists the occurrences of debts, providers and one-off bills ([#77](https://github.com/darthjee/ward/issues/77))". #77 closed |
| [docs/agents/modules/bank/ui.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/ui.md), deferred note | "Drilling from a statement to a ledger filtered to its rows is deferred: [#176](https://github.com/darthjee/ward/issues/176)." Open, exempt |
| [docs/agents/modules/bank/ui.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/ui.md), provider bill archiving | "there is no per-bill archiving yet (*Archive an individual provider bill*, [#141](https://github.com/darthjee/ward/issues/141))". Open, exempt |
| [docs/agents/modules/bank/ui.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/ui.md), calendar deferred note | Names *Combined calendar across owners* ([#101](https://github.com/darthjee/ward/issues/101)) and *Calendar feed (iCal / .ics)* ([#102](https://github.com/darthjee/ward/issues/102)). Both open, exempt |
| [docs/agents/modules/bank/ui.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/ui.md), `## Differences from the original spec` | Ends with "(split-provider spec, [#124](https://github.com/darthjee/ward/issues/124))". #124 closed. The section compares against a deleted spec |

Link inventory, verified per issue:

| File | Links | Attribution (in scope) | Open planned work (exempt) |
|---|---|---|---|
| `bank.md` | 16 | #26, #48, #49, #50, #51, #52, #53, #54, #55, #56, #57, #71, #77, #119 -> 14 | #93, #94 -> 2 |
| `accounts.md` | 4 | #11 -> 1 | #93, #95, #177 -> 3 |
| `transactions.md` | 9 | #71 -> 1 | #86, #87, #88, #89, #90, #96, #104, #175 -> 8 |
| `reconciliation.md` | 7 | #85 -> 1, plus plain `#157` (twice) and `#164 to #168` | #86, #88, #95, #175, #176, #177 -> 6 |
| `ui.md` | 8 | #55, #77, #119, #124 -> 4 | #101, #102, #141, #176 -> 4 |
| total | 44 | 21 | 23 |

## Proposal

Five files, and the shape of the change differs by file.

### bank.md

The build schedule at the end of the opening paragraph is removed. Every issue it lists is closed, so applying the rule "keep only the issues that are actually open" leaves an empty list and the sentence goes with it. The ownership statement that precedes it stays untouched, and the paragraph keeps telling the reader what bank data is and who owns it.

```text
Before
  Bank data is **user-or-organization-owned**: every record belongs to exactly one owner, the
  user (Personal) or an organization (see [Organizations -> Data ownership](...)). Built by Epic
  [#26]: backend [#48], [#50], [#52], [#54], [#71], [#56]; frontend [#49], [#51], [#53], [#55],
  [#57] and [#77] (Calendar views, still open).
  Provider bills (a provider holding N recurring / one-off bills) came with Epic [#119].

After
  Bank data is **user-or-organization-owned**: every record belongs to exactly one owner, the
  user (Personal) or an organization (see [Organizations -> Data ownership](...)).
  A provider holds N provider bills, each recurring or one-off.
```

The `## Differences from the original spec` section is deleted in full. Its facts are already stated elsewhere (the `/api` prefix under the ownership contract, the owner lookup indexes in `accounts.md`), and its last bullet is only a pointer.

The deferred note for #93 and #94 is not touched.

### accounts.md

Two changes. The dated "#11" marker is dropped from the account-number rule, and the `## Differences from the original spec` section is deleted in full.

Every bullet of the deleted section is already stated in the page, in `ui.md` (delete shown from the ledger's `total_count`) or in `backend/routes/bank.md` (unknown `type` answers 400), so nothing moves.

The no-authorship sentence and the deferred list keep their links to #95, #177 and #93.

### transactions.md

The `## Differences from the original spec` section is deleted in full, which also removes both occurrences of #71.

One fact moves into the `sentToAccountantAt` row of the entity table: the `sent_to_accountant_at` key is absent, not `null`, on every other transaction and ledger row. The other bullets are already stated (ordering under `## Ledger`; mark clearing in `provider-expense.md`; the past-the-last-page answer in `backend/routes/bank.md`).

Everything else in the file is exempt: the #86, #87, #88, #89, #90, #96, #104 and #175 links all point at open issues and stay exactly where they are, in prose and in `## Deferred`.

### reconciliation.md

The opening loses its build and fold attribution. The `## Deferred` section keeps all six links and loses only the fold-time reference. In `## Alternatives considered`, "rejected for this epic" becomes "rejected".

```text
Before (opening)
  Statement checkpoints, cleared transactions and their lock, for every account type of the
  [bank module](../bank.md). Epic [#85], built by #164 to #168 and folded into these docs by [#157].

After (opening)
  Statement checkpoints, cleared transactions and their lock, for every account type of the
  [bank module](../bank.md).

Before (Deferred intro)
  Recorded here with the follow-up epics created at fold time ([#157]):

After (Deferred intro)
  Follow-up epics:
```

### ui.md

Three markers are removed in place - #55, #77 and #119 - and the `## Differences from the original spec` section is deleted in full, which removes #124 with it. Before deleting it, four facts move into the body:

- Calendar, Pay dialog: "paid on" is limited to the browser's local today, while the server accepts up to UTC today plus one day.
- Schedule fields: the **Bills from** autofill uses the browser's local today, while the backend fallback uses UTC today.
- Context and links: a remembered context is checked against the loaded `/orgs.json` list only at the entry point; a direct stale URL renders `NotFound` with "Go to Personal".
- Calendar, Undo: undoing a paid provider or one-off entry also warns that the recorded charge may already have been sent to the accountant.

Every other bullet is already stated in the page, in `provider-expense.md` (CSV line endings) or in `backend/routes/bank.md` (`record_charge` rejected for debts).

The deferred notes for #101, #102, #141 and #176 stay exactly as they are.

### Semantics

1. A build or fold schedule is removed whole. Listing which issues built a module in which order serves nobody reading the current state, and the list cannot be repaired by trimming because every entry is closed.
2. A trimmed list that would end up empty is deleted with its sentence. In `bank.md` the rule "keep only the issues that are actually open" resolves to zero entries, because all thirteen are closed.
3. A parenthetical issue marker that dates or attributes a rule is removed and the rule stays: #11, #55, #77 and #119 each close a sentence that is otherwise complete.
4. A section comparing the module with a spec folder that no longer exists is deleted, in `bank.md`, `accounts.md`, `transactions.md` and `ui.md`. Each bullet is checked first: a current fact not stated anywhere else in the docs moves into the body in the present tense.
5. A fact wrapped in an origin clause is restated in the present tense. "Provider bills ... came with Epic #119" becomes "A provider holds N provider bills, each recurring or one-off."
6. A deferred-work note is untouched. Every deferred note in these five files points at an open issue.
7. A stale claim is removed, not corrected. `#77` is described as "still open" and is closed; the sentence goes, and nothing replaces it, because the calendar note in `ui.md` already states that the calendar exists.
8. A section that is deleted takes every link inside it, whatever the class. #71 disappears twice with the `transactions.md` comparison section, and #124 disappears with the `ui.md` one.

### Scope boundary

| Kind | Example | In scope |
|---|---|---|
| A. Prose history (full URLs and plain `#N` text) | "built by Epic #26", "came with Epic #119", "folded into these docs by #157", "since #47", a marker like "([#55])" dating a rule | Yes |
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

- No file in this sub-issue contains a sentence that exists only to attribute a build, a fold or a date to an issue or pull request.
- `bank.md` does not contain the strings "Built by Epic", "still open", or any link to #26, #48, #49, #50, #51, #52, #53, #54, #55, #56, #57, #71, #77 or #119.
- `bank.md` still states that bank data is user-or-organization-owned with exactly one owner, and still states what provider bills are.
- `bank.md` still contains its two links to #93 and #94.
- `bank.md`, `accounts.md`, `transactions.md` and `ui.md` have no `## Differences from the original spec` section.
- The facts listed in the Proposal as moving into the body of `transactions.md` and `ui.md` are stated there.
- `accounts.md` still links #93, #95 and #177; `transactions.md` still links #86, #87, #88, #89, #90, #96, #104 and #175; `ui.md` still links #101, #102, #141 and #176.
- `reconciliation.md` still links #86, #88, #95, #175, #176 and #177, and its opening no longer names #85, #157 or any of #164 to #168.
- Every remaining issue link in the five files resolves to an open issue. Each describes work not yet done, except the `#86` notes, which are left to #187.
- The bank description remains coherent across the five pages: a reader going from `bank.md` to any sub-page finds no contradiction introduced by the removals.
- No page contains a claim about an issue's state, such as "still open", "now closed" or "not built yet" attached to a specific number, except where the issue is genuinely open and the statement is in a deferred note.

## Design decisions

| Decision | Choice | Rationale |
|---|---|---|
| The `bank.md` build schedule | Removed whole | Every one of its thirteen issues is closed. The rule "keep only the open ones" therefore empties it |
| The `#77` "still open" claim | Removed, not corrected | The claim is false and the fact it guards - calendar views exist - is already stated in `ui.md` |
| `#119` in the `bank.md` opening | Removed, and its fact restated in present tense | Same class as the schedule it sits next to. The provider-bill definition is live content and is kept as a sentence |
| `## Differences from the original spec` in four files | Section deleted; unstated facts moved into the body first | No spec folder remains to compare with, but some bullets are the only mention of current behaviour in the page |
| `reconciliation.md` `## Deferred` section | Kept, with its six links | All are open epics. The section describes work the module does not have |
| The `(#157)` inside the `## Deferred` intro | Removed, intro reworded | #157 is the closed fold issue. The section does not need to say when it was written |
| Deferred notes in prose | Untouched, exactly where they are | Consolidating them would be a documentation restructure, not a reference cleanup |
| Parenthetical markers like "([#55])" | Removed, sentence kept | The sentence is complete without the marker; only the attribution was the marker |
| Coherence across the five files | Verified as an acceptance criterion | `bank.md` indexes the sub-pages, so a removal in one can leave a contradiction in another |
| Enforcement | Manual review checklist only | No CI gate was chosen for the epic. The checklist below is the gate |

### Edge cases (pinned)

- A build schedule whose entries are all closed is deleted, not trimmed to nothing and left as a stub sentence. `bank.md` is the case.
- A sentence whose only content was the schedule is deleted. The ownership sentence that precedes the schedule is separate and stays.
- A false state claim is not replaced by a corrected claim. `#77` is simply removed as a reference; the docs do not start asserting which issues are closed.
- A parenthetical marker at the end of a bullet is removed together with its surrounding parentheses, so no empty "()" remains.
- A deleted section takes every link inside it. The only ones are #71 and #124, both closed.
- A plain `#N` inside a removed sentence goes with the sentence. `#164 to #168` in `reconciliation.md` is a range written as plain text and leaves with the fold clause.
- A deferred note that mentions an issue by name and by link keeps both. Removing a link never removes the mention when the mention states the missing capability.
- A deferred note referencing another page's anchor, such as `bills.md#provider-bills`, keeps the anchor link; that is not an issue link.
- The `## Deferred` heading in `transactions.md` and `reconciliation.md` survives with its rows intact; only the fold-time wording in `reconciliation.md` changes.
- A reference inside a code block or fenced example is left alone. These five files contain none in the parts read.

## Implementation notes

- Documentation only. No source file, test, migration or configuration change.
- `AGENTS.md` is not edited, so its `_Last updated: YYYY-MM-DD_` line does not need a bump. If a later revision touches `AGENTS.md`, the bump becomes mandatory under `contributing.md`.
- The PR body does not need an "Environment Variables & Settings" section: no variable or setting changes.
- Prefer separate commits for pure deletions and for rewrites, per `contributing.md`. A workable split: one commit per file, and inside `bank.md` one commit for the schedule and one for the provider-bill restatement.
- `bank.md` declares itself the module overview and carries the index of the sub-pages. Read it first and last: the removals in `ui.md`, `transactions.md`, `accounts.md` and `reconciliation.md` must not leave the overview promising a section that no longer exists.
- Half of the links in these files are open planned work. The reviewer's main risk is not over-deletion of the attribution but accidental removal of a deferred note: a mechanical "delete any line with an issue link" pass would destroy most of the module's roadmap.
- `transactions.md` and `ui.md` have deferred notes both in prose and in a list. Both copies stay. Do not merge them, do not deduplicate them into one place.
- The four deleted sections were checked bullet by bullet against `docs/agents/`; the outcome is in the Proposal. Recheck if those pages changed since.
- No page links to an anchor in any of the four deleted sections. `debt.md` links to the equivalent section of `bills.md`, which belongs to #198.
- Headings that survive are not renamed.
- The security rules under `accounts.md` -> Data sensitivity and ownership are unchanged apart from dropping the #11 marker.
- The reference counts are per distinct issue per file; several issues are linked more than once in a file.
- Linked transfers: #182 to #186 are closed and merged, while the epic #86 and its docs fold #187 are open. See the known exception below.
- The `#192` epic and its other sub-issues are out of scope (#194, #195 and #196 are closed; #198 is open). `product.md`, `deployment.md`, `specs.md`, the auth pages, `backend/routes/bank.md`, `bank/bills.md`, `bank/provider-expense.md`, `bank/debt.md` and `bank/investment.md` belong to the sub-issues that own them.
- The PR must state which links were removed and, for each removed sentence, that its content was preserved in the page or was empty. Removals that were not empty: the provider-bill definition in `bank.md`, the reconciliation subject in `reconciliation.md` and the facts moved out of the deleted sections.

## Testing

No automated tests exist for documentation content and none is added by this sub-issue. Verification is a manual checklist, applied to the PR:

1. Scan the five files for `github.com/darthjee/(ward|citadel|kerghan)/(issues|pull)/` and confirm every remaining hit resolves to an open issue.
2. Scan the five files for plain `#N` and confirm zero hits outside a deferred note that states an open issue.
3. Scan `bank.md` for `Built by`, `still open`, `came with` and `Epic` and confirm zero hits.
4. Scan `bank.md`, `accounts.md`, `transactions.md` and `ui.md` for `Differences from the original spec` and confirm zero hits.
5. Scan `reconciliation.md` for `built by`, `folded` and `fold time` and confirm zero hits in the opening and in the `## Deferred` intro.
6. Confirm `bank.md` still contains both links to #93 and #94, unchanged.
7. Confirm `accounts.md` still contains #93, #95 and #177; `transactions.md` still contains #86, #87, #88, #89, #90, #96, #104 and #175; `reconciliation.md` still contains #86, #88, #95, #175, #176 and #177; `ui.md` still contains #101, #102, #141 and #176.
8. Read each modified page top to bottom for dangling references such as "as mentioned above", "see the issue", "the original spec" or "at fold time".
9. Diff the links before and after on each file: every removed link must be class A or sit in a deleted section, and no non-issue link may be lost.
10. Confirm `bank.md` still states the ownership rule and what provider bills are.
11. Read the five files in index order - `bank.md`, then the four sub-pages - and confirm no statement in the overview contradicts a statement in a sub-page.
12. Confirm no page asserts the state of a specific issue number, such as "still open", "now closed" or "not built yet".
13. Confirm headings, tables and lists render correctly in the GitHub preview.

## Linked transfers (known exception)

The `#86` deferred note in `transactions.md` says a transfer is still two independent manual transactions, and `reconciliation.md` lists linked transfers as not built. The transfer code is merged (#182 to #186), so the first statement is out of date. #187 is open and scoped to rewrite these notes and document transfers, so this sub-issue leaves them unchanged. #197 stays a pure reference cleanup and does not wait for #187.

## Context

Origin: sub-issue of the epic in [issue #192](https://github.com/darthjee/ward/issues/192), opened as [issue #197](https://github.com/darthjee/ward/issues/197) with the comment "Spawned from #192". Responsible agent: `architect`. Carries the labels `Bug`, `Documentation` and `Spawned`.

Affected surface: `docs/agents/modules/bank.md`, `docs/agents/modules/bank/accounts.md`, `docs/agents/modules/bank/transactions.md`, `docs/agents/modules/bank/reconciliation.md` and `docs/agents/modules/bank/ui.md`.

Reference documents read for this sub-issue:

- [AGENTS.md](https://github.com/darthjee/ward/blob/main/AGENTS.md), which defines the structural path convention (class C), lists the bank module in the module table and requires all documentation in English.
- [docs/agents/contributing.md](https://github.com/darthjee/ward/blob/main/docs/agents/contributing.md), which sets commit granularity, the PR description requirements, the `AGENTS.md` last-updated rule and the instruction to keep each module's page in sync with what is built.
- [docs/agents/specs.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs.md), whose *Completed specs* rows for the bank module and for reconciliation establish which of the cited issues were fold-time epics and which were build issues, and therefore which are class A. This is also where the class B exemption comes from.
- The state of every cited issue, read from the GitHub API on 2026-12-03. Closed: #11, #26, #48 through #57, #71, #77, #85, #119, #124, #157 and #164 through #168. Open: #86, #87, #88, #89, #90, #93, #94, #95, #96, #101, #102, #104, #141, #175, #176 and #177 (#157 and #164 to #168 appear only as plain text). This split is what separates class A from class D in these files, and it is the single most important input to this sub-issue.
