# Create the five parts

Create `docs/agents/backend/routes/auth/` and move each flow's endpoint sections into its own
file, verbatim. Cut by heading, not by line number, so earlier edits cannot shift the ranges
(line numbers in the main plan's Context table are a guide only).

## Shape of every part

```markdown
# Routes — Auth → <Part title>

[Routes — Auth](../auth.md) holds the introduction, the shared behavior (gate `401`, error
codes, cache policy), the access token cookie and the source files.

<one-sentence intro naming the flow and its controller>

## `METHOD /path`
...
```

- Endpoint headings go up one level: `### \`POST /auth/login.json\`` becomes
  `## \`POST /auth/login.json\``. The anchor text (`#post-authloginjson`) is unchanged.
- Everything under each endpoint heading (tables, JSON blocks, prose, bullet lists) is copied
  unchanged. Positional words such as "below" stay as they are (see the main plan's Notes).
- The one-sentence part intro is new framing text, like the bank parts' back-link line; it
  replaces the dropped `## Endpoints` / `## Account routes` headings and adds no rule.

## Parts and their contents (in source order)

| File | Title | Sections moved |
|---|---|---|
| `auth/sessions.md` | Sessions | `POST /auth/login.json`, `POST /auth/register.json`, `POST /auth/refresh.json`, `DELETE /auth/logoff.json`, `POST /auth/status.json` (intro: served by `AuthController`) |
| `auth/password-recovery.md` | Password recovery | `POST /auth/recover.json`, `POST /auth/reset-password.json` (intro: served by `AuthController`) |
| `auth/device-authorization.md` | Device authorization | `POST /auth/authorization-requests.json`, `.../:uuid/poll.json`, `.../mine.json`, `.../:uuid/authorize.json`, `.../:uuid/deny.json` (intro: served by `AuthorizationRequestController`) |
| `auth/account.md` | Account | `GET /auth/account.json`, `PATCH /auth/account.json` (intro: served by `AuthController`, both authenticated); the `## Account routes` heading is dropped |
| `auth/organizations.md` | Organizations | The `## Organization routes` body (the "Served by `OrganizationController`..." paragraph and the shared-behavior bullet list) becomes the part's introduction, with its heading dropped; then `GET /orgs.json`, `POST /orgs.json`, `GET /orgs/:orgId.json`, `PATCH /orgs/:orgId.json` |

`auth/organizations.md` needs no extra intro sentence: the moved "Served by..." paragraph is
its intro.

## Link fixes inside moved text (only in `auth/organizations.md`)

- `[Organizations](../../modules/auth/organizations.md)` → `../../../modules/auth/organizations.md`
- `[gate \`401\`](#gate-401)` → `[gate \`401\`](../auth.md#gate-401)`
- `[Organizations → Roles](../../modules/auth/organizations.md#roles)` →
  `../../../modules/auth/organizations.md#roles`

No other moved section carries a markdown link (verified with `grep -n '](' auth.md`); re-run
that grep on each new part to confirm. Do not add `#gate-401` links to the account or
device-authorization parts.

## Files to Change

- `docs/agents/backend/routes/auth/sessions.md` — new; 5 session endpoints.
- `docs/agents/backend/routes/auth/password-recovery.md` — new; 2 recovery endpoints.
- `docs/agents/backend/routes/auth/device-authorization.md` — new; 5 device-authorization
  endpoints.
- `docs/agents/backend/routes/auth/account.md` — new; 2 account endpoints.
- `docs/agents/backend/routes/auth/organizations.md` — new; organization intro + 4 `/orgs`
  endpoints, with the three link fixes above.
