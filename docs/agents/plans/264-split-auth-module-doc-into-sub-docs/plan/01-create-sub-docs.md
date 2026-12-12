# Create the five topic sub-docs

Create five new files under `docs/agents/modules/auth/`, each holding sections moved
**verbatim** from `docs/agents/modules/auth.md` (nothing summarized, nothing dropped). Each file
starts with:

```markdown
# Auth — <Topic>

<One-sentence scope line.> Part of the [Auth module](../auth.md).
```

followed by the moved `##`/`###` sections at their original heading levels and text, so the
existing anchors survive.

| File | Title | Moved content (original line range) |
|---|---|---|
| `routes.md` | Auth — Routes | `## Routes` with its intro, tables, *Admin tool routes (`AdminController`, `/admin` prefix)* and *Organization routes (`OrganizationController`)* (13–104) |
| `entities.md` | Auth — Entities | `## Entities (`auth_` table prefix)` (116–168) |
| `jwt-refresh.md` | Auth — JWT/refresh-token flow | `## JWT/refresh-token flow` incl. `### Session-lookup gate` (169–245) |
| `device-authorization.md` | Auth — Device-authorization flow | `## Device-authorization flow` and all `###` subsections: Entity, Device-authorization routes, Status machine, Poll-token contract, Enumeration safety, Hardening limits (246–327) |
| `admin-and-events.md` | Auth — Admin authorization and events | `## Admin authorization`, `` ## `user.registered` event ``, `` ## `password-recovery.requested` event `` (328–372) |

While moving:

- Add one `../` to every relative link (e.g. `../backend/routes/auth.md` →
  `../../backend/routes/auth.md`, `../architecture/caching.md` → `../../architecture/caching.md`,
  `../architecture/security.md#session-lookup-gate` →
  `../../architecture/security.md#session-lookup-gate`).
- Replace positional in-text references to other sections ("above", "below", "see 'Routes'")
  with links to the sibling sub-doc (e.g. `device-authorization.md`'s "Same compact-table
  convention as 'Routes' above" → "Same compact-table convention as [Routes](routes.md)"), and
  references to sections that stay in the index (CSRF, Testing) with `../auth.md#<anchor>`.
- Plain-text paths like `docs/agents/architecture/modular-pattern.md` are repo-rooted and need
  no change.

Confirm with `wc -l docs/agents/modules/auth/*.md` that each new file is under 300 lines.

## Files to Change

- `docs/agents/modules/auth/routes.md` — new, holds the Routes section.
- `docs/agents/modules/auth/entities.md` — new, holds the Entities section.
- `docs/agents/modules/auth/jwt-refresh.md` — new, holds the JWT/refresh-token flow and Session-lookup gate.
- `docs/agents/modules/auth/device-authorization.md` — new, holds the Device-authorization flow.
- `docs/agents/modules/auth/admin-and-events.md` — new, holds Admin authorization and both events.
