# Issue: Split bank transfers doc into sub-docs

## Description

`docs/agents/modules/bank/transfers.md` is 327 lines long, above the 300-line limit for agent docs. Split it into a short index doc plus a sibling folder of topic sub-docs.

Parent epic: #262.

## Problem

The transfers module doc has grown past the 300-line limit, which makes it harder for agents to load and navigate. The other oversized docs of epic #262 are being split the same way.

## Expected Behavior

- `modules/bank/transfers.md` becomes a short index: intro, scope, alternatives considered, deferred, links, plus a table or list pointing to each sub-doc.
- `modules/bank/transfers/model.md`: link model and pair rule (about 50 lines).
- `modules/bank/transfers/operations.md`: creating a transfer, edit and delete, bill payments, link and unlink, validation when linking, unlinking, reconciliation (about 120 lines).
- `modules/bank/transfers/cross-cutting.md`: concurrency and locks, roles and data sensitivity (including "The `transfer` field"), caching, performance, edge cases (about 100 lines).
- Every resulting file (index and sub-docs) is under 300 lines.
- No content is lost: every section of the original lives in the index or in exactly one sub-doc.

## Solution

Follow the precedent of #209 (`modules/bank/bills.md` + `modules/bank/bills/`): the original file becomes a short index that keeps the overview and links to the sub-docs.

Links to update:

- **Inbound anchors that move**:
  - `backend/routes/bank/transfers.md` → `#creating-a-transfer` (now in `operations.md`)
  - `backend/routes/bank/transactions.md` → `#edit-and-delete` (now in `operations.md`)
  - `architecture/caching.md` and `modules/bank.md` → `#caching` (now in `cross-cutting.md`)
- **Inbound links to the file itself** (`specs.md`, `modules/bank.md` table row, routes docs) stay valid, since the index keeps the path. Update the `modules/bank.md` table description to mention the sub-docs.
- **Outbound relative links** inside moved sections (`reconciliation/...`, `bills/...`, `ui/...`, `../../architecture/...`, `../../backend/...`) gain one `../` level in the sub-docs.
- **Intra-doc anchors** (`#pair-rule`, `#bill-payments`, `#edit-and-delete`, `#deferred`) become cross-file links where the target moved to another file.
- Also check `AGENTS.md`, `docs/agents/index.md`, `.claude/agents/*` and `.github/agents/*` for references, with no broken links at the end.

Docs-only change: no code changes.

## Benefits

- Every transfers doc stays under the 300-line limit.
- Agents load only the topic they need.
- Consistent structure with the other split bank docs (bills, reconciliation, ui).
