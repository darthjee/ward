# Issue: Split auth organizations doc into sub-docs

## Description

`docs/agents/modules/auth/organizations.md` is 306 lines long, above the 300-line limit. Split it into an index doc plus sub-docs, following the precedent of #209 (`modules/bank/bills.md` + `modules/bank/bills/`): the original file becomes a short index doc that keeps the overview and links to a sibling folder of topic sub-docs.

Parent epic: #262.

## Problem

The organizations doc exceeds the 300-line limit for agent docs, making it harder for agents to load and navigate. Its two largest sections (owner-context mechanism, about 60 lines, and security rules, about 63 lines) are self-contained topics that fit naturally into their own files.

## Expected Behavior

- The index `docs/agents/modules/auth/organizations.md` keeps: Summary, Entities, Roles, Membership and ownership, Data ownership, and Deferred, plus links to the sub-docs.
- `docs/agents/modules/auth/organizations/owner-context.md` holds: Active context and Owner-context mechanism.
- `docs/agents/modules/auth/organizations/security.md` holds: Security rules (including the `data-access` checks subsection) and Edge cases.

### Acceptance criteria

- Every resulting file (index and sub-docs) is under 300 lines.
- No content is lost: every section of the original lives in the index or in exactly one sub-doc.
- All references to moved sections are updated (`AGENTS.md`, `docs/agents/index.md`, `.claude/agents/*`, `.github/agents/*`, and cross-links between docs), with no broken links.
- Docs-only change: no code changes.

## Solution

1. Create `docs/agents/modules/auth/organizations/` with `owner-context.md` and `security.md`, moving the sections listed above verbatim (adjusting relative link depths for the new folder level).
2. Replace the moved sections in the index with a short "Sub-docs" list linking to each new file.
3. Repoint anchor links that target moved sections. Links to `#roles`, `#data-ownership` and other sections that stay in the index need no change. Known links to moved sections:
   - `#owner-context-mechanism`: `docs/agents/architecture/backend.md`, `docs/agents/modules/bank.md` → `auth/organizations/owner-context.md#owner-context-mechanism`
   - `#security-rules`: `docs/agents/architecture/security.md` → `auth/organizations/security.md#security-rules`
4. Check the other files that mention `auth/organizations` (`AGENTS.md`, `docs/agents/index.md`, `docs/agents/folder-structure.md`, `.claude/agents/data-access.md`, `.claude/agents/security.md`, `.github/agents/data-access.agent.md`, etc.) and add sub-doc entries where they list the doc tree or point at moved content.

### Sequencing

The prerequisite split of `modules/auth.md` (#264) is already merged, so this can proceed now.

## Benefits

- Every file stays under the 300-line limit.
- Agents reviewing security or owner-context behavior (`security`, `data-access`, `backend`) can load just the relevant sub-doc.
