# Remove old issue references: auth docs

## Problem

The auth documentation describes itself by pointing at the issues that produced it. `organizations.md` opens by naming the epic that decided organizations, the two sub-issues that specified them, the two issues that built them, and then the epic and two issues that added role enforcement. `user-approval.md` ends with a Reference section that attributes the whole feature to another repository. `backend/routes/admin.md` dates one response field to an issue.

`docs/agents/` is read by AI agents implementing the next issue. Those agents need the current state of the system, not the sequence of issues and pull requests that produced it. A reader of the `organizations.md` opening today learns who built what and in which order, while the fact that matters - organizations exist, are reusable by any module, and carry role enforcement - is buried in the attribution.

The three files carry 17 issue links in total plus plain `#N` text, but that number is misleading. Most of the links in `organizations.md` point at epics that are still open, and those are planned work describing the current state, not history. The verified split is in the table below.

This sub-issue is part of the epic in #192. It is the one sub-issue of the epic whose files mix open planned work with history in the same paragraphs, so the scope boundary does more work here than anywhere else.

## Current behaviour (reference)

Verified on 2026-12-03 against `main`.

| Location | Behaviour today |
|---|---|
| [docs/agents/modules/auth/organizations.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/auth/organizations.md), opening paragraph | "Decided by Epic [#26](https://github.com/darthjee/ward/issues/26) (sub-issues [#28](https://github.com/darthjee/ward/issues/28) and [#40](https://github.com/darthjee/ward/issues/40)), built by [#46](https://github.com/darthjee/ward/issues/46) (backend) and [#47](https://github.com/darthjee/ward/issues/47) (frontend)." #26, #46 and #47 are closed. Pure attribution |
| [docs/agents/modules/auth/organizations.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/auth/organizations.md), opening paragraph | "The permission system (role enforcement) comes from the *Organization permission system* epic [#81](https://github.com/darthjee/ward/issues/81), built by [#143](https://github.com/darthjee/ward/issues/143) (backend) and [#144](https://github.com/darthjee/ward/issues/144) (frontend)." #81 is closed. Attribution. The fact it carries, role enforcement, is already stated in `## Summary` and `## Roles` |
| [docs/agents/modules/auth/organizations.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/auth/organizations.md), target member-management rules | "for [#82](https://github.com/darthjee/ward/issues/82) and [#83](https://github.com/darthjee/ward/issues/83) (not built)". Both are open, labelled `Idea` and `Epic`. Exempt |
| [docs/agents/modules/auth/organizations.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/auth/organizations.md), `## Membership and ownership` | "(The first organization spec, #28, auto-created one at registration; #40 reversed that before it was built.)" Plain `#N`, pure history. The live fact (registration creates no organization) is stated in the sentence before it |
| [docs/agents/modules/auth/organizations.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/auth/organizations.md), joining and closing paragraph | Names the *Joining organizations* epic ([#82](https://github.com/darthjee/ward/issues/82)) and the *Closing (deleting) organizations* epic ([#83](https://github.com/darthjee/ward/issues/83)). Both open. Exempt |
| [docs/agents/modules/auth/organizations.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/auth/organizations.md), active-context note | "no `created_by` column (see the *Authorship / audit trail* epic, [#95](https://github.com/darthjee/ward/issues/95))". #95 open. Exempt |
| [docs/agents/modules/auth/organizations.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/auth/organizations.md), limits | Rate limiting `POST /orgs.json` attributed to the *Organization-creation rate limit* epic ([#84](https://github.com/darthjee/ward/issues/84)). #84 open. Exempt |
| [docs/agents/modules/auth/organizations.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/auth/organizations.md), limits | Moving a record between owners and sharing a personal record with an organization deferred to epics [#93](https://github.com/darthjee/ward/issues/93) and [#94](https://github.com/darthjee/ward/issues/94). Both open. Exempt |
| [docs/agents/modules/auth/organizations.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/auth/organizations.md), closing list of deferred epics | Lists #82, #83, #84, #93 and #94 with links. All open. Exempt |
| [docs/agents/modules/auth/organizations.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/auth/organizations.md), `## Differences from the original spec` | Compares the built module with a spec folder that no longer exists. No issue link, but pure history |
| [docs/agents/modules/auth/user-approval.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/auth/user-approval.md), `## Reference` | "Ported from Kerghan's user-approval flow", followed by a Kerghan docs page link, Kerghan epic [#389](https://github.com/darthjee/kerghan/issues/389), Kerghan docs fold [#394](https://github.com/darthjee/kerghan/issues/394), four Kerghan commit links and Citadel epic [#1](https://github.com/darthjee/citadel/issues/1) |
| [docs/agents/modules/auth/user-approval.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/auth/user-approval.md), `## Reference`, second paragraph | "Citadel adaptations: the refresh token travels in the request body and lives in `localStorage` (no cookie), there is no default user, and env vars use the `WARD_` prefix." Three live facts wrapped in an origin story |
| [docs/agents/backend/routes/admin.md](https://github.com/darthjee/ward/blob/main/docs/agents/backend/routes/admin.md), search endpoint note | "(`status.json` also returns `userId` in its logged-in answer since #47, but the admin page keeps using `currentUserId`)" |

Link inventory, verified per issue:

| File | Distinct linked issues | Attribution (in scope) | Open planned work (exempt) |
|---|---|---|---|
| `organizations.md` | 14 | #26, #28, #40, #46, #47, #81, #143, #144 -> 8 (8 link occurrences, plus plain `#28` and `#40`) | #82, #83, #84, #93, #94, #95 -> 6 (14 link occurrences) |
| `user-approval.md` | 3 | #389 and #394 (kerghan), #1 (citadel) -> 3 | none |
| `admin.md` | 0 URLs, plain `#N` | `since #47` | none |

## Proposal

Three files, three different shapes of change. No new section is created and no surviving section changes its meaning.

### organizations.md

The opening paragraph loses its two attribution sentences and gains nothing: `## Summary` and `## Roles` already state that roles are enforced.

```text
Before
  Organizations let domain data belong to a group of users instead of one user.
  They are a general concept that any module may reuse, so they live in the
  `auth` module next to `User`, not in `bank`. Part of the [Auth module](../auth.md).
  Decided by Epic [#26] (sub-issues [#28] and [#40]), built by [#46] (backend)
  and [#47] (frontend). The permission system (role enforcement) comes from the
  *Organization permission system* epic [#81], built by [#143] (backend) and
  [#144] (frontend).

After
  Organizations let domain data belong to a group of users instead of one user.
  They are a general concept that any module may reuse, so they live in the
  `auth` module next to `User`, not in `bank`. Part of the [Auth module](../auth.md).
```

In `## Membership and ownership`, the parenthetical "(The first organization spec, #28, auto-created one at registration; #40 reversed that before it was built.)" is deleted whole.

The `## Differences from the original spec` section is deleted in full.

The links to the six open epics stay exactly where they are, in prose and in the closing list.

### user-approval.md

The `## Reference` section is deleted in full, including the "Ported from Kerghan's user-approval flow" sentence, the Kerghan docs page link, the two Kerghan issue links, the four Kerghan commit links and the Citadel epic link.

The three facts inside the "Citadel adaptations" paragraph are kept and move into their own present-tense paragraph, without the word Citadel and without any origin attribution.

```text
After
  The refresh token travels in the request body and lives in `localStorage`
  (no cookie), there is no default user, and env vars use the `WARD_` prefix.
```

### admin.md

One clause loses four words.

```text
Before
  (`status.json` also returns `userId` in its logged-in answer since #47, but
  the admin page keeps using `currentUserId`)

After
  (`status.json` also returns `userId` in its logged-in answer, but the admin
  page keeps using `currentUserId`)
```

### Semantics

1. An attribution clause ("decided by", "built by", "comes from the epic") is removed together with its issue links. It exists only to establish authorship and order.
2. A live fact carried by an attribution clause is kept as a present-tense statement, unless the page already states it elsewhere. The permission-system sentence carries one - role enforcement exists - which `## Summary` and `## Roles` already state, so nothing is added.
3. Issue links to open epics stay untouched, in prose and in the closing list. They are planned work, which describes the current state.
4. A section that exists only to record provenance is deleted whole, not trimmed. `## Reference` in `user-approval.md` and `## Differences from the original spec` in `organizations.md` both fall under this rule.
5. Facts that happen to live inside a deleted provenance section survive as ordinary prose. The three refresh-token facts are current Ward behaviour and do not depend on where the code came from.
6. The word "Citadel" and the word "Kerghan" disappear from these pages. Nothing a reader needs requires knowing the code was adapted from another project.
7. A dated clause loses the date and keeps the assertion: `since #47` goes, "`status.json` also returns `userId` in its logged-in answer" stays.
8. The same number can have two fates. `#47` is attribution in `organizations.md` and a date in `admin.md`; both occurrences are removed, for different reasons.
9. No heading outside the two deleted sections is renamed.

### Scope boundary

| Kind | Example | In scope |
|---|---|---|
| A. Prose history (full URLs and plain `#N` text) | "removed by #58", "since #47", "decided by Epic #26", "built by #46", a Reference entry that only cites the issue that requested a decision | Yes |
| B. Required traceability | The *Folded into*, *Epic* and *Follow-up epics* columns of `docs/agents/specs.md` | No, and none of the three files in this sub-issue has such a column |
| C. Structural path | `docs/agents/issues/<issue_id>_<issue_name>.md` and `docs/agents/plans/<issue_id>_<topic>/` | No |
| D. Open planned work or a real known gap | a deferred concern whose issue is still open | No: kept, stated in one line with its link |

Links to issues or pull requests in other repositories (`darthjee/citadel`, `darthjee/kerghan`) follow the same rules as `darthjee/ward` links. Here they are all class A. Links to external documentation, source files, OCI images and other repositories' non-issue pages are kept, except when they sit inside a section that is deleted whole.

### Rewriting rules applied to these files

1. State the rule or behaviour in the present tense.
2. Keep the technical content the reference was carrying.
3. Delete sentences that exist only to attribute or date a change.
4. Never invent a rationale the current text does not contain. If a sentence had no content beyond the reference, delete it.
5. Removing only the URL or number is not enough: no dangling sentence may remain.

## Expected

- No file in this sub-issue contains a sentence that exists only to attribute a decision, a build or an origin to an issue or pull request.
- `organizations.md` no longer contains links to #26, #28, #40, #46, #47, #81, #143 or #144.
- `organizations.md` still contains every link to the six open issues #82, #83, #84, #93, #94 and #95, in prose and in the closing list, unmodified.
- `organizations.md` still states, in `## Summary` and `## Roles`, that roles are enforced.
- `organizations.md` no longer tells the history of the first organization spec, and still states that registration creates no organization.
- `organizations.md` has no `## Differences from the original spec` section.
- `user-approval.md` has no `## Reference` section, no Kerghan link, no Citadel link and no commit link.
- `user-approval.md` still states the refresh-token storage, the absence of a default user and the `WARD_` env prefix.
- `admin.md` states that `status.json` returns `userId` without dating the change.
- No sentence in the three files points at an issue that the page no longer links to.
- Every remaining issue link in the three files resolves to an open issue that describes work not yet done.

## Design decisions

| Decision | Choice | Rationale |
|---|---|---|
| Open epics #82, #83, #84, #93, #94, #95 | Kept exactly where they are, prose and closing list, links included | All six are open with labels `Idea` and `Epic`. Open planned work describes the current state, which is the whole point of the epic |
| Attribution in the `organizations.md` opening | Removed, links included | "Decided by", "built by" and "comes from the epic" carry no information a reader of the current system needs |
| The permission-system sentence | Deleted, no replacement in the opening | `## Summary` and `## Roles` already state that roles are enforced; a new sentence would be redundant |
| The `#28` / `#40` parenthetical | Deleted whole | Pure history; the live fact precedes it |
| `## Reference` in `user-approval.md` | Deleted whole, including the four commit links and the Kerghan docs page link | Provenance only. The facts it framed are stated in the body |
| "Citadel adaptations" paragraph | Kept, rewritten in present tense, no origin attribution | The three statements are current Ward behaviour. Losing them would break the auth docs |
| `## Differences from the original spec` | Deleted whole, not rewritten | There is no spec folder left to compare with. A rewrite would have to invent the comparison |
| `since #47` in `admin.md` | Clause removed, assertion kept | The date is history, the field behaviour is not |
| Renaming headings | Not done | No heading that survives changes meaning, so no anchor outside the deleted sections moves |
| Enforcement | Manual review checklist only | No CI gate was chosen for the epic. The checklist below is the gate |

### Edge cases (pinned)

- A section deleted whole takes its links with it, whatever their class. The Kerghan docs page link and the four commit links leave with `## Reference` because the section that framed them no longer exists.
- A fact inside a deleted section is rescued before the section is deleted. Nothing that describes current behaviour is lost with the heading.
- A cross-repository issue link is treated as class A unless the issue is open. #389, #394 and Citadel #1 sit in the deleted section, so their state does not matter.
- A number with two roles keeps neither. `#47` is removed from `organizations.md` as attribution and from `admin.md` as a date.
- A deferred epic mentioned by name but without a link keeps the name. Removing a link never removes the mention when the mention carries the state.
- If a heading is renamed or removed, every link to that anchor must be fixed, including links in files outside this sub-issue's list. `## Reference` and `## Differences from the original spec` are the two headings at risk; check for inbound anchors before deleting.
- A reference inside a code block or fenced example is left alone. The three files contain none in the parts read.
- A sentence mixing history and a live constraint keeps the constraint only, without duplicating a statement the page already makes.

## Implementation notes

- Documentation only. No source file, test, migration or configuration change.
- `AGENTS.md` is not edited, so its `_Last updated: YYYY-MM-DD_` line does not need a bump. If a later revision touches `AGENTS.md`, the bump becomes mandatory under `contributing.md`.
- The PR body does not need an "Environment Variables & Settings" section, even though `user-approval.md` mentions env vars. No variable is added, removed or renamed.
- Prefer separate commits for pure deletions and for rewrites, per `contributing.md`. A workable split: one commit for the `organizations.md` opening, one for deleting `## Differences from the original spec`, one per section of `user-approval.md`, one for `admin.md`.
- `admin.md` is long and was read in excerpts during this analysis. One plain `#N` occurrence - `since #47` - was found, but the PR must re-scan the whole file before claiming completeness.
- `organizations.md` is the file where over-deletion is most likely, because eight attribution links and six planned-work links share paragraphs. Review it against the scope boundary rather than reading it as a general cleanup.
- Before deleting the two sections, check for inbound anchor links from other pages. `docs/agents/index.md`, `AGENTS.md` and `modules/auth.md` all reference the auth pages.
- The `#192` epic and its other sub-issues are out of scope. `product.md`, `modules/bank*`, `deployment.md`, `backend/routes/bank.md` and `specs.md` belong to the sub-issues that own them.
- The PR must state which links were removed and, for each removed sentence, that its content was preserved in the page or was empty. Three pieces of content here were not empty: role enforcement (already stated in `## Summary` and `## Roles`), the three refresh-token facts and the `userId` assertion. All three are preserved. The facts in `## Differences from the original spec` are also already stated in `organizations.md` or `backend/routes/auth.md`.

## Testing

No automated tests exist for documentation content and none is added by this sub-issue. Verification is a manual checklist, applied to the PR:

1. Scan the three files for `github.com/darthjee/(ward|citadel|kerghan)/(issues|pull)/` and confirm every remaining hit is an open `darthjee/ward` issue in `organizations.md`. Zero hits expected in `user-approval.md` and `admin.md`.
2. Scan the three files for plain `#N` and confirm zero hits.
3. Scan the three files for `Kerghan`, `Citadel` and `original spec` and confirm zero hits.
4. Confirm all 14 link occurrences to #82, #83, #84, #93, #94 and #95 are present and unchanged, in prose and in the closing list of `organizations.md`.
5. Read the `organizations.md` opening and `## Summary` and confirm they still state that organizations are reusable by any module and that roles are enforced.
6. Read `user-approval.md` and confirm the refresh-token storage, the absence of a default user and the `WARD_` prefix are still stated.
7. Read the `admin.md` search endpoint note and confirm the `userId` behaviour is still stated without a date.
8. Read each modified page top to bottom for dangling references such as "as mentioned above", "see the issue" or "ported from".
9. Diff the links before and after on each file: every removed link must be class A or sit in a deleted section, and no non-issue external link may be lost.
10. Search the repository for anchor links into `## Reference` and `## Differences from the original spec` and confirm none survive.
11. Confirm headings, tables and lists render correctly in the GitHub preview.

## Context

Origin: sub-issue of the epic in [issue #192](https://github.com/darthjee/ward/issues/192), opened as [issue #196](https://github.com/darthjee/ward/issues/196) with the comment "Spawned from #192". Responsible agent: `architect`.

Affected surface: `docs/agents/modules/auth/organizations.md`, `docs/agents/modules/auth/user-approval.md` and `docs/agents/backend/routes/admin.md`.

Reference documents read for this sub-issue:

- [AGENTS.md](https://github.com/darthjee/ward/blob/main/AGENTS.md), which defines the structural path convention (class C) and requires all documentation in English.
- [docs/agents/contributing.md](https://github.com/darthjee/ward/blob/main/docs/agents/contributing.md), which sets commit granularity, the PR description requirements and the `AGENTS.md` last-updated rule.
- [docs/agents/specs.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs.md), whose Lifecycle and Conventions sections define class B.
- The state of issues #26, #81, #46, #47, #82, #83, #84, #93, #94 and #95, read from the GitHub API on 2026-12-03. #26, #46, #47 and #81 are closed; #82, #83, #84, #93, #94 and #95 are open and labelled `Idea` and `Epic`. This split is what separates class A from class D in these files.
