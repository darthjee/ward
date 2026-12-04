# Repoint inbound anchored links

Change exactly these six links, one line each, nothing else in those files:

| File:line | From | To |
|---|---|---|
| `docs/agents/backend/routes/admin.md:109` | `auth.md#post-authreset-passwordjson` | `auth/password-recovery.md#post-authreset-passwordjson` |
| `docs/agents/modules/auth/organizations.md:9` | `../../backend/routes/auth.md#organization-routes` | `../../backend/routes/auth/organizations.md` |
| `docs/agents/modules/auth/organizations.md:72` | `../../backend/routes/auth.md#patch-orgsorgidjson` | `../../backend/routes/auth/organizations.md#patch-orgsorgidjson` |
| `docs/agents/modules/auth.md:94` | `../backend/routes/auth.md#organization-routes` | `../backend/routes/auth/organizations.md` |
| `docs/agents/specs.md:75` | `backend/routes/auth.md#organization-routes` | `backend/routes/auth/organizations.md` |
| `docs/agents/specs.md:79` | `backend/routes/auth.md#organization-routes` | `backend/routes/auth/organizations.md` |

Note: a `grep -v issues/` filter hides the two `specs.md` hits (their rows contain GitHub issue
URLs); search with `grep -rn 'auth\.md#' docs/agents --include=*.md` and exclude only the
`docs/agents/issues/` and `docs/agents/plans/` directories by path.

Plain links without an anchor (`modules/auth.md` 15/41/124/267,
`modules/auth/user-approval.md` 17/90, `summary.md:48`, `index.md:27`) stay as they are.

## Files to Change

- `docs/agents/backend/routes/admin.md` — line 109 link.
- `docs/agents/modules/auth/organizations.md` — lines 9 and 72 links.
- `docs/agents/modules/auth.md` — line 94 link.
- `docs/agents/specs.md` — lines 75 and 79 links.
