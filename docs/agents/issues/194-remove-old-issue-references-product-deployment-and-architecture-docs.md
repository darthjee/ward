# Issue: Remove old issue references: product, deployment and architecture docs

## Problem

The product, deployment and architecture pages explain decisions by pointing at old issues. `docs/agents/` is read by AI agents implementing the next issue; they need the current state of the system, not the sequence of issues and pull requests that produced it.

### Files

| File | History references |
|---|---|
| `docs/agents/product.md` | 8 links, plus plain `#N` |
| `docs/agents/deployment.md` | 2 links, plus plain `#N` |
| `docs/agents/architecture/backend.md` | plain `#N` text |
| `docs/agents/architecture/frontend.md` | plain `#N` text |
| `docs/agents/summary.md` | plain `#N` text |

Link counts are unique issue URLs per file. Plain `#N` text is also in scope, so re-scan each file before editing.

### Stale statements

Some references hide statements that are no longer true. They are fixed in this issue, since rule 1 requires stating the current behaviour:

- `docs/agents/deployment.md` says the backend connects to MySQL without TLS, both under the release pipeline's out-of-scope list and under *Known gaps*. TLS is implemented and mandatory in production (`WARD_MYSQL_SSL`, see `backend/src/database/mysql-ssl.ts` and `docs/agents/environment-variables.md`). Remove both claims, stating the current behaviour where the page needs it; if *Known gaps* is left empty, remove its heading.
- `docs/agents/product.md` marks the `bank` module as "Implemented (Calendar views pending)". The Calendar views exist, so the status is just "Implemented".

Re-check any other claim attached to a reference against the code before rewriting it.

## Expected Behavior

Every statement in these files stands on its own, with no sentence that exists only to point at an issue or pull request, except entries for open planned work or real known gaps.

In `architecture/frontend.md`, comments inside fenced blocks (such as the directory tree) are left alone.

### Open work and known gaps

Planned work and real known gaps describe the current state, so they stay: state each in one line and keep its issue link. Check the issue and the code before deciding: a "gap" or "pending" item that is already implemented is a false claim and is removed. A closed issue that only narrates history is removed.

For this issue:

- `docs/agents/product.md`: the open entries under *Deferred* and *What's still open* stay, including the "linked from" sentences. In the "#82–#104" range, #85 is closed, so reword it so it does not imply every number in the range is open.
- `docs/agents/deployment.md`: *Known gaps* is still removed, heading included, because its only entry (TLS) is implemented.

### Scope boundary

| Kind | Example | In scope |
|---|---|---|
| A. Prose history (full URLs and plain `#N` text) | "removed by #58", "since #47", a Reference entry that only cites the issue that requested a decision | Yes |
| B. Required traceability | The *Folded into*, *Epic* and *Follow-up epics* columns of `docs/agents/specs.md` | No |
| C. Structural path | `docs/agents/issues/<issue_id>_<issue_name>.md` and `docs/agents/plans/<issue_id>_<topic>/` | No |
| D. Open planned work or a real known gap | a deferred concern whose issue is still open | No: kept, stated in one line with its link |

Links to issues or pull requests in other repositories (`darthjee/citadel`, `darthjee/kerghan`) follow the same rules. Links to external documentation, source files, OCI images and other repositories' non-issue pages are kept.

### Edge cases

- A section whose only entries are issue links loses its heading too.
- A table row whose only content is an issue link is removed; a table with no rows left is removed with its heading.
- A sentence mixing history and a live constraint keeps the constraint only.
- A reference inside a code block or fenced example is left alone.
- If a heading is renamed or removed, fix every link to that anchor, including links in files outside this issue's list.

## Solution

### In and out of scope

In scope:

- History references in the five files: full links, plain `#N` and "Epic #10".
- Rewording open-work entries (see above), and fixing the two stale claims, plus any other stale claim in a sentence that carries a reference.
- The *Reference* section of `docs/agents/deployment.md`: only the Epic #10 line is removed; the three external links stay.

Out of scope:

- "#49+" inside the directory tree in `docs/agents/architecture/frontend.md` (code block).
- Auditing the rest of these pages for stale content; unrelated findings get their own issue.
- The `docs/agents/specs.md` traceability columns.
- Any code or configuration change.

`AGENTS.md` is also in scope for one change: its module table repeats "Implemented (Calendar views pending #77)". Set that status to "Implemented" and bump its `_Last updated: YYYY-MM-DD_` line, as `docs/agents/contributing.md` requires.

### Rewriting rules

1. State the rule or behaviour in the present tense. "Bills are split per provider because #175 required it" becomes "Bills are split per provider."
2. Keep the technical content the reference was carrying. If the linked issue is the only place a constraint is explained, write that constraint into the page first.
3. Delete sentences that exist only to attribute or date a change ("introduced in", "changed by", "removed in", "see the issue for context").
4. Never invent a rationale the current text does not contain. If a sentence had no content beyond the reference, delete it.
5. Removing only the URL or number is not enough: no dangling sentence may remain.

### Verification

- Scan the listed files for `github.com/darthjee/<repo>/(issues|pull)/` and for plain `#N`; every remaining hit must be exempt.
- Read each modified page top to bottom for dangling references ("as mentioned above", "see the issue").
- Confirm every technical constraint behind a removed reference still appears in the page.
- Diff the links before and after: no non-issue link is lost.
- Confirm headings, tables and lists render in the GitHub preview.

### Pull request

Documentation only: no source, test, migration or configuration change, and `AGENTS.md` changes only as described under *In and out of scope*. Write in English. The PR states which links were removed and, for each removed sentence, that its content was preserved in the page or was empty. Prefer separate commits for pure deletions and for rewrites.

### Responsible agent

architect
