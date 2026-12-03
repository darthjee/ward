# Issue: Remove old issue references: specs hub

## Description

Remove the history narration from the *Completed specs* section of `docs/agents/specs.md`, leaving the required traceability links untouched.

This sub-issue is part of the epic in #192. Its scope is narrower than the epic's: the epic covers 15 files, this one covers only the specs hub, and it is the one place in the epic where in-scope and exempt references sit side by side in the same table row.

## Problem

`docs/agents/specs.md` is the permanent hub for feature specs. Its *Completed specs* table records, for each finished feature, the description of the feature, the permanent docs that now hold it, the epic it came from and the follow-up epics it left behind. The table's *Feature* column, and one sentence in the section intro, narrate the sequence of issues that built, folded and removed each spec.

`docs/agents/` is read by AI agents implementing the next issue. Those agents need the current state of the system, not the sequence of pull requests that produced it. A reader of the *Feature* column today learns that reconciliation was built by #164 to #168 and that its spec folder was removed by #157, while the only fact that matters for the work ahead is what reconciliation now does and where its definition lives.

The hub also carries a large amount of issue-reference volume: 33 unique issue URLs, plus plain `#N` mentions. All of those URLs sit in columns that the hub's own Lifecycle and Conventions rules require, and those columns are out of scope. The history narration is what this sub-issue removes.

### Current behaviour (reference)

| Location | Behaviour today |
|---|---|
| [docs/agents/specs.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs.md) § *Completed specs*, intro line | Reads "Features whose specs were folded into the permanent docs, and where their definition lives now." The first clause narrates a past event; the second describes the present state |
| [docs/agents/specs.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs.md) § *Completed specs*, *Feature* column, reconciliation row | "Reconciliation (statement checkpoints, cleared transactions and their lock); built by #164 to #168, specs were `specs/reconciliation/`, removed by #157" - the parenthetical is live content, the three clauses after it are history |
| [docs/agents/specs.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs.md) § *Completed specs*, *Feature* column, permission-system row | "Organization permission system (`owner` / `admin` / `user` enforced per action); built by #143 (backend) and #144 (frontend), folded by #145" |
| [docs/agents/specs.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs.md) § *Completed specs*, *Feature* column, split-provider row | "Split provider: a provider holds N recurring / one-off provider bills; specs were `specs/split-provider/`, removed by #126" |
| [docs/agents/specs.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs.md) § *Completed specs*, *Feature* column, deployment row | "Deployment (Render backend, SSH-hosted proxy and frontend, tag-driven CircleCI release); specs were `specs/deploy/`, removed by #16" |
| [docs/agents/specs.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs.md) § *Completed specs*, *Feature* column, bank row | "Bank module (`bank`: accounts, business expenses, bills); specs were the `banking` feature folder, removed by #58" |
| [docs/agents/specs.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs.md) § *Completed specs*, *Feature* column, organizations row | "Organizations (`auth` module; a dependency of `bank`); specs were the `auth` feature folder, removed by #58" |
| [docs/agents/specs.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs.md) § *Completed specs*, *Feature* column, user-approval row | "User approval (optional admin approval of new registrations, plus the session-lookup gate it needs); specs were `specs/user-approval/`, removed by #7" |
| [docs/agents/specs.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs.md) § *Completed specs*, *Folded into*, *Epic* and *Follow-up epics* columns | Carry issue and documentation links. Required by Lifecycle step 4 and by the Conventions Reference rule. Exempt |
| [docs/agents/specs.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs.md) § *Lifecycle* step 4 | Requires that the epics created at fold time have their URLs recorded in the lasting docs and in the *Follow-up epics* column. Exempt |
| [docs/agents/specs.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs.md) § *Conventions* | Requires every spec file to end with a Reference section where commits and issues are linked by URL. Exempt |
| [docs/agents/specs.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs.md) § *Active specs* | Reads "none". Exempt, and stays as is |

## Expected Behavior

- The *Feature* column of *Completed specs* contains no issue number, no `#N` text and no reference to a spec folder path or folder name.
- The *Feature* column still describes every feature and its scope, so a reader understands what the feature is without opening any other page.
- The *Folded into*, *Epic* and *Follow-up epics* columns are byte-identical to their previous content, URLs and anchors included.
- The *Active specs* section still reads "none".
- The Lifecycle and Conventions sections are unchanged, including the rules that require issue URLs.
- The section intro for *Completed specs* is a present-tense statement of where definitions live, with no narration of events.
- The file has the same number of sections, the same table with the same four columns, and the same number of rows.
- No heading text changes, so no anchor changes, so no link into this file needs updating.
- Every statement in the file stands on its own, with no sentence that exists only to point at an issue or pull request.

## Solution

### Proposal

The rewrite touches one sentence of prose and one column of one table. The shape of the file does not change: same sections, same table, same four columns, same row order.

```text
Before (Feature column)
  Reconciliation (statement checkpoints, cleared transactions and their lock);
  built by #164 to #168, specs were `specs/reconciliation/`, removed by #157

After (Feature column)
  Reconciliation (statement checkpoints, cleared transactions and their lock)
```

```text
Before (Completed specs intro)
  Features whose specs were folded into the permanent docs, and where their
  definition lives now.

After (Completed specs intro)
  Features whose definition now lives in the permanent docs, and where.
```

#### Semantics

1. The *Feature* column states what the feature is and what it covers, in the present tense. It does not state which issues built it, when it was folded, or which issue removed its spec folder.
2. The parenthetical detail inside a feature name is content, not history. "(`owner` / `admin` / `user` enforced per action)", "(Render backend, SSH-hosted proxy and frontend, tag-driven CircleCI release)" and "(`bank`: accounts, business expenses, bills)" all stay.
3. A `specs were <path>` clause is removed even when no issue number appears in it. The spec folder it names no longer exists; naming it describes a past state of the repository, and the *Folded into* column already states where the definition lives now.
4. The "specs were the `banking` feature folder" and "specs were the `auth` feature folder" phrasings are removed under the same rule as the `specs/<feature>/` path form. The distinction between a path and a named folder is incidental.
5. The *Folded into* column keeps every link, including anchor fragments such as `modules/auth/organizations.md#roles` and `backend/routes/bank.md#minimum-role`.
6. The *Epic* and *Follow-up epics* columns keep every URL, including the cross-repository one pointing at `darthjee/citadel`. They also keep plain `#N` text where it appears.
7. The section intro describes only where definitions live now. The word "folded" as a past event is dropped; the reader is told where the definition is, not how it got there.
8. Rows whose *Feature* cell would become empty after the removal are deleted. No row in the current table is in that position, because every feature name survives; the rule is stated for completeness and for future edits.
9. No heading is renamed or removed. The anchors `#active-specs` and `#completed-specs` are referenced from the Lifecycle steps and from outside the file, and nothing in this rewrite empties a section.

#### Scope boundary

| Kind | Example | In scope |
|---|---|---|
| A. Prose history (full URLs and plain `#N` text) | "removed by #58", "since #47", "built by #164 to #168", "specs were `specs/reconciliation/`", a Reference entry that only cites the issue that requested a decision | Yes |
| B. Required traceability | The *Folded into*, *Epic* and *Follow-up epics* columns of `docs/agents/specs.md` | No |
| C. Structural path | `docs/agents/issues/<issue_id>_<issue_name>.md` and `docs/agents/plans/<issue_id>_<topic>/` | No |
| D. Open planned work or a real known gap | a deferred concern whose issue is still open | No: kept, stated in one line with its link |

Links to issues or pull requests in other repositories (`darthjee/citadel`, `darthjee/kerghan`) follow the same rules as `darthjee/ward` links. Links to external documentation, source files, OCI images and other repositories' non-issue pages are kept.

#### Rewriting rules applied to this file

1. State the rule or behaviour in the present tense. The feature description becomes a plain present-tense statement.
2. Keep the technical content the reference was carrying. The parenthetical descriptions are that content and are preserved verbatim.
3. Delete sentences and clauses that exist only to attribute or date a change: "built by", "folded by", "removed by", "specs were".
4. Never invent a rationale the current text does not contain. If a clause had no content beyond the reference, delete it.
5. Removing only the URL or number is not enough: no dangling sentence may remain.

### Design decisions

| Decision | Choice | Rationale |
|---|---|---|
| Treatment of `specs were <path>` | Removed, same as `built by` and `removed by` | The folder no longer exists. Naming it describes a past state of the repository, and the *Folded into* column already answers where the definition lives |
| Treatment of "specs were the `banking` feature folder" | Removed under the same rule as the path form | The difference between a path and a named folder is incidental; both are history |
| Section intro | Rewritten to present tense | Answers carried over from the interview round. Leaving it would keep the only narration left in the section after the column is cleaned |
| Parenthetical feature detail | Kept verbatim | It is the feature's definition, not its history in disguise. Removing it would leave bare names |
| *Epic* / *Follow-up epics* columns | Untouched, plain `#N` included | Required traceability under Lifecycle step 4 and the Conventions Reference rule |
| Row order | Unchanged | The table is chronological by fold, and reordering would create a diff nobody asked for |
| Renaming headings | Not done | Would break `#active-specs` and `#completed-specs` anchors used inside the file and from outside it |
| Enforcement | Manual review checklist only | No CI gate was chosen for the epic. The checklist below is the gate |

#### Edge cases (pinned)

- A *Feature* cell that contains only a feature name and history clauses keeps the name and loses the clauses. For example "Deployment (Render backend, SSH-hosted proxy and frontend, tag-driven CircleCI release); specs were `specs/deploy/`, removed by #16" becomes "Deployment (Render backend, SSH-hosted proxy and frontend, tag-driven CircleCI release)".
- A *Feature* cell that would become empty is a table row removal. No current row reaches that state.
- Semicolons that separated a feature name from a history clause are removed together with the clause, so no trailing `;` remains in the cell.
- A `#N` appearing inside *Epic* or *Follow-up epics* is left untouched; the same digits inside *Feature* are removed.
- The cross-repository link `https://github.com/darthjee/citadel/issues/1` in the *Epic* column of the user-approval row stays, because it is class B.
- The annotation "(folded, see the permission-system row)" attached to `#81` in the organizations *Follow-up epics* cell stays. It is a cross-reference between rows of the same table, not history narration.
- Anchor fragments in *Folded into* links (`#roles`, `#organization-routes`, `#minimum-role`, `#reconciliations`, `#permissions-organization-roles`) stay, and no heading they point at is touched.
- A reference inside a code block or a fenced example is left alone. The file currently has no such block.
- If a heading is ever renamed or removed in a later change, every link to that anchor must be fixed, including links in files outside this sub-issue's list. That is a rule for future edits, not an action here.

### Implementation notes

- Documentation only. No source file, spec, test, migration or configuration changes.
- `AGENTS.md` is not edited, so its `_Last updated: YYYY-MM-DD_` line does not need a bump. If a later revision touches `AGENTS.md`, the bump becomes mandatory under `contributing.md`.
- The PR body does not need an "Environment Variables & Settings" section: no variable or setting changes.
- Prefer separate commits for pure deletions and for rewrites, per `contributing.md`: one commit removes the history clauses from the *Feature* column, another rewrites the section intro if the two changes read more clearly apart.
- The PR must state which links were removed and, for each removed clause, that its content was preserved in the page or was empty. Here every removed clause was empty of content beyond the reference, except `specs were <path>`, whose content - where the definition lives - is carried by the *Folded into* column.
- This is the highest-risk file in the epic for over-deletion, because exempt and in-scope references share table rows. Review it against the scope boundary explicitly rather than reading it as a general cleanup.
- The `#192` epic and its other sub-issues are out of scope. Changes to `product.md`, the `modules/` pages, `deployment.md`, `backend/routes/bank.md` and the auth pages belong to the sub-issues that own them.

### Testing

No automated tests exist for documentation content and none is added by this sub-issue. Verification is a manual checklist, applied to the PR:

1. Scan `docs/agents/specs.md` for `github.com/darthjee/(ward|citadel|kerghan)/(issues|pull)/` and for plain `#N`. Every remaining hit must be in the *Folded into*, *Epic* or *Follow-up epics* columns, or in the Lifecycle or Conventions text.
2. Scan the *Feature* column alone and confirm zero issue URLs and zero `#N`.
3. Scan the *Feature* column for `specs/`, `specs were` and `feature folder`, and confirm zero hits.
4. Read each *Feature* cell and confirm it states what the feature is; flag any cell that now reads as a bare label with no description.
5. Diff the *Folded into*, *Epic* and *Follow-up epics* columns before and after and confirm no character changed, anchor fragments included.
6. Read the section intro and confirm it contains no past-tense narration and no issue number.
7. Confirm the file still has the *Lifecycle* and *Conventions* sections unmodified and that *Active specs* still reads "none".
8. Confirm the table has four columns, the same row count, and that headings, tables and lists render correctly in the GitHub preview.
9. Confirm no link anywhere in the repository points at a heading of this file that was renamed or removed.

### Context

Origin: sub-issue of the epic in [issue #192](https://github.com/darthjee/ward/issues/192), opened as [issue #195](https://github.com/darthjee/ward/issues/195) with the comment "Spawned from #192". Responsible agent: `architect`.

Affected surface: `docs/agents/specs.md` only. The [issues index](https://raw.githubusercontent.com/darthjee/ward/main/docs/agents/index.md) lists it under Architecture as a hub page.

Reference documents read for this sub-issue:

- [docs/agents/specs.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs.md), whose Lifecycle steps 4 and 5 and Conventions Reference rule create the class B exemption, and whose *Completed specs* table holds the in-scope text.
- [AGENTS.md](https://github.com/darthjee/ward/blob/main/AGENTS.md), which defines `docs/agents/issues/<issue_id>_<issue_name>.md` and `docs/agents/plans/<issue_id>_<topic>/` as the structural path convention (class C) and requires all documentation in English.
- [docs/agents/contributing.md](https://github.com/darthjee/ward/blob/main/docs/agents/contributing.md), which sets commit granularity, the PR description requirements and the `AGENTS.md` last-updated rule.
