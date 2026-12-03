# Clean up organizations.md

Three removals, nothing added.

1. Opening paragraph: delete both attribution sentences ("Decided by Epic #26 ... #47
   (frontend)." and "The permission system (role enforcement) comes from ... #144 (frontend)."),
   so the paragraph ends at "Part of the [Auth module](../auth.md)." Re-wrap the lines. Role
   enforcement is already stated in `## Summary` and `## Roles`, so add no replacement.
2. `## Membership and ownership`: delete the whole parenthetical "(The first organization spec,
   #28, auto-created one at registration; #40 reversed that before it was built.)". Keep
   "Registration touches only `auth_users`: no organization and no membership are created." and
   the following "Users create organizations from ..." sentence, then re-wrap the bullet.
3. Delete the `## Differences from the original spec` section in full. It is the last section, so
   the file must end after the `## Deferred` list with a single trailing newline.

The facts of the deleted section are already stated elsewhere: table names and
`ON DELETE RESTRICT` (`## Entities`), the single owner (`## Membership and ownership`), name
validation (`## Security rules`), `PATCH` validation order and list ordering
(`backend/routes/auth.md`), the mechanism names and `@StrictBody()`
(`## Owner-context mechanism`), and the proxy `/api` prefix (`## Active context`).

Do not touch any mention or link of #82, #83, #84, #93, #94 or #95, in prose or in `## Deferred`.

## Files to Change
- `docs/agents/modules/auth/organizations.md` — remove the opening attribution, the `#28` / `#40`
  parenthetical and the `## Differences from the original spec` section.
