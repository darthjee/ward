# Rewrite auth.md as the index

Remove every endpoint section (and the `## Endpoints`, `## Organization routes`,
`## Account routes` headings with them) from `docs/agents/backend/routes/auth.md`, and add a
link table to the five parts. The page then contains, in order:

1. `# Routes — Auth` and the introduction, unchanged in this step except for one link:
   `[Organization routes](#organization-routes)` → `[Organization routes](auth/organizations.md)`.
   (The `GET /auth/account.json` correction is step 06, a separate commit.)
2. A new `## Parts` section, placed where `## Endpoints` was:

   | Part | Endpoints |
   |---|---|
   | [Sessions](auth/sessions.md) | login, register, refresh, logoff, status |
   | [Password recovery](auth/password-recovery.md) | recover, reset-password |
   | [Device authorization](auth/device-authorization.md) | create, poll, mine, authorize, deny |
   | [Account](auth/account.md) | `GET` / `PATCH /auth/account.json` |
   | [Organizations](auth/organizations.md) | `/orgs.json`, `/orgs/:orgId.json` |

   Use the full `METHOD /path` in the Endpoints column if it stays readable; the column is
   navigation only and must list exactly the 18 routes of step 02.
3. `## Shared behavior` with `### Gate \`401\``, `### Error codes` (whole table, both admin rows,
   both `admin.md` links unchanged) and `### Cache policy` (text unchanged, including "All the
   routes above are" — see main plan Notes).
4. `## Access token cookie` — unchanged.
5. `## Source files` — unchanged.

Anchors that must still exist in the index: `#shared-behavior`, `#gate-401`, `#error-codes`,
`#cache-policy`, `#access-token-cookie`, `#source-files`. `admin.md` and
`../../architecture/caching.md` links keep their prefixes (the file does not move).

## Files to Change

- `docs/agents/backend/routes/auth.md` — endpoint sections removed, `## Parts` table added,
  intro's organization-routes link repointed.
