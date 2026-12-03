# Plan: Remove old issue references: specs hub

Issue: [195-remove-old-issue-references-specs-hub.md](../issues/195-remove-old-issue-references-specs-hub.md)

## Overview
Remove the history narration from the *Completed specs* section of `docs/agents/specs.md`: the
history clauses in the *Feature* column and the past-event wording of the section intro. Every
required traceability link stays untouched. Documentation only, owned by `architect`.

## Context
`docs/agents/specs.md` is the permanent hub for feature specs. Agents reading it need the current
state of the system, not the sequence of issues that built, folded and removed each spec. In the
*Completed specs* table, in-scope history (the *Feature* column) and exempt traceability (the
*Folded into*, *Epic* and *Follow-up epics* columns) share the same rows, so the edit must be
surgical to avoid over-deletion.

## Implementation Steps

### Step 1 — Remove the history clauses from the Feature column
In each of the seven rows of the *Completed specs* table, edit only the first cell. Drop the
history clause together with the semicolon that introduced it, and keep the rest verbatim,
parenthetical detail included. The resulting cells, in the unchanged row order, are:

1. `Reconciliation (statement checkpoints, cleared transactions and their lock)`
2. ``Organization permission system (`owner` / `admin` / `user` enforced per action)``
3. `Split provider: a provider holds N recurring / one-off provider bills`
4. `Deployment (Render backend, SSH-hosted proxy and frontend, tag-driven CircleCI release)`
5. ``Bank module (`bank`: accounts, business expenses, bills)``
6. ``Organizations (`auth` module; a dependency of `bank`)`` (the semicolon inside the
   parentheses is content and stays)
7. `User approval (optional admin approval of new registrations, plus the session-lookup gate it needs)`

No row ends up with an empty *Feature* cell, so no row is deleted. Commit this change on its own.

### Step 2 — Rewrite the Completed specs intro in the present tense
Replace the sentence under `## Completed specs`:

- Before: `Features whose specs were folded into the permanent docs, and where their definition lives now.`
- After: `Features whose definition now lives in the permanent docs, and where.`

Commit this change separately from Step 1.

## Files to Change
- `docs/agents/specs.md` — strip the history clauses from the *Feature* column of *Completed
  specs* and rewrite that section's intro sentence.

## Notes
- Do not touch the *Folded into*, *Epic* or *Follow-up epics* columns. They stay byte-identical,
  including anchor fragments, plain `#N` text, the `darthjee/citadel` URL and the
  "(folded, see the permission-system row)" annotation.
- Do not touch *Lifecycle*, *Conventions* or *Active specs* (which keeps reading "none"), rename
  any heading, reorder rows, or edit `AGENTS.md`.
- Verification is manual, following the issue's *Testing* checklist. Useful checks:
  - Columns two to four are unchanged (expect no output):
    `diff <(git show origin/main:docs/agents/specs.md | grep '^|' | cut -d'|' -f3-) <(grep '^|' docs/agents/specs.md | cut -d'|' -f3-)`
  - The *Feature* column has no issue or spec-folder text (expect no output):
    `sed -n '/^## Completed specs/,$p' docs/agents/specs.md | grep '^|' | cut -d'|' -f2 | grep -nE '#[0-9]|github\.com|specs/|specs were|feature folder'`
  - Headings, the four-column table and its seven rows render correctly in the GitHub preview.
- A search of the repository's Markdown files for `specs.md#` returned no hits while planning,
  and no heading changes anyway.
- PR description: state what was removed. No issue or PR URL is removed, only the plain mentions
  #164 to #168, #157, #143, #144, #145, #126, #16, #58 (twice) and #7 in the *Feature* column.
  Those clauses carried no content beyond the reference, except `specs were <path>`, whose useful
  content (where the definition lives) is carried by the *Folded into* column. No "Environment
  Variables & Settings" section is needed.
- The untracked `docs/agents/issues/85-reconciliation.md` in the working tree is unrelated and
  must not be committed with this issue.
- Other files of the epic (#192) belong to their own sub-issues.
- No CI job validates this file, so there are no CI checks to run.
