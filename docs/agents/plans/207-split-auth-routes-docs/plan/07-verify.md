# Verify

Documentation-only, so this checklist replaces specs. Paste the two inventories into the PR
description.

1. **Inventory after** (endpoint headings are now `##`):

   ```bash
   grep -ohE '^#{2,3} `(GET|POST|PUT|PATCH|DELETE) [^`]+`' \
     docs/agents/backend/routes/auth.md docs/agents/backend/routes/auth/*.md \
     | sed -E 's/^#+ `//; s/`$//' | sort > <scratchpad>/auth-after.txt
   diff <scratchpad>/auth-before.txt <scratchpad>/auth-after.txt   # no output
   sort <scratchpad>/auth-after.txt | uniq -d                     # no output
   wc -l <scratchpad>/auth-after.txt                              # 18
   ```

   Also confirm `auth.md` alone yields zero endpoint headings.
2. **Pure move check**: for each part, diff its body against the corresponding range of
   `git show HEAD~N:docs/agents/backend/routes/auth.md` (the pre-split version) after
   normalizing the `##`/`###` level; the only differences allowed are the heading level, the
   part title/back-link/intro lines, the dropped section headings and the three link fixes in
   `auth/organizations.md`.
3. **Gate 401**: `grep -rn 'gate-401' docs/agents/backend/routes` — the only reference is
   `../auth.md#gate-401` in `auth/organizations.md`, and `### Gate \`401\`` is still in `auth.md`.
4. **Hub**: each of the six links in `docs/agents/backend/routes.md` (index + five parts)
   resolves to an existing file; the splitting rule mentions "flow".
5. **Introduction**: `auth.md` names both `GET /auth/account.json` and
   `PATCH /auth/account.json` as authenticated.
6. **Error codes**: the table in `auth.md` still has four rows, including `USER_NOT_PENDING`
   and `CANNOT_DENY_SELF`, with both `admin.md` links.
7. **No dangling anchors**:
   `grep -rn 'auth\.md#' docs/agents --include=*.md | grep -v '^docs/agents/\(issues\|plans\)/'`
   — every remaining hit targets an anchor that exists in the index (`#shared-behavior`,
   `#gate-401`, `#error-codes`, `#cache-policy`, `#access-token-cookie`, `#source-files`) or is
   the organizations module page's own anchors (`modules/auth/organizations.md#...`, which are
   unaffected). Then open each of the six repointed links from step 05 and confirm the target
   file (and anchor, for the two anchored ones) exists.
8. **Relative links in parts**: for every `](` in `docs/agents/backend/routes/auth/*.md`,
   resolve the path from the `auth/` directory and confirm the file exists.

## Files to Change

- None (verification only).
