# Update the docs paths

Change only the paths of moved files. Afterwards, search `docs/agents/` (except `issues/` and `plans/`) and `AGENTS.md` for leftovers:

```bash
git grep -nE 'auth/(dto/)?(admin\.(controller|service)|admin-update-user|search-users)' -- docs/agents AGENTS.md ':!docs/agents/issues' ':!docs/agents/plans'
```

It should return nothing. Paths to `core/auth/admin.guard.ts` and `admin-only.decorator.ts` do not change.

## Files to Change

- `docs/agents/backend/routes/admin.md` — intro (`auth/admin/admin.controller.ts`, `auth/admin/admin.service.ts`) and the "Source files" table (those two plus `auth/admin/dto/search-users.dto.ts` and `auth/admin/dto/admin-update-user.dto.ts`)
- `docs/agents/modules/auth.md` — in `## Testing`, the paths of `admin.controller.review.e2e-spec.ts`, `admin.service.spec.ts` and `admin.controller.e2e-spec.ts` become `tests/auth/admin/...`
