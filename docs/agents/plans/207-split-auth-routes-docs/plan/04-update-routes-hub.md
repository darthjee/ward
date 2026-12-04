# Update the routes hub

In `docs/agents/backend/routes.md`:

1. Extend the Auth entry with the five parts as a nested list, mirroring the Bank entry. Keep
   the existing summary, and add a sentence that the index holds the cross-cutting rules
   (shared behavior, access token cookie, source files) and each part holds one flow:

   ```markdown
   - [Auth](routes/auth.md) — `/auth/*.json`: login, register, refresh, logoff, status, recovery,
     device authorization; plus the organization routes (`/orgs.json`, `/orgs/:orgId.json`).
     The index holds the cross-cutting rules (shared behavior, access token cookie, source
     files); each part holds one flow:
     - [Sessions](routes/auth/sessions.md)
     - [Password recovery](routes/auth/password-recovery.md)
     - [Device authorization](routes/auth/device-authorization.md)
     - [Account](routes/auth/account.md)
     - [Organizations](routes/auth/organizations.md)
   ```

2. Amend the closing splitting rule so the auth split does not contradict it:

   ```markdown
   When a domain page is split, it uses `<domain>.md` (an index with the cross-cutting rules) plus
   `<domain>/<part>.md` (one part per controller, tightly coupled controller pair, or flow when a
   single controller holds most of a domain's endpoints), as `bank` (per controller) and `auth`
   (per flow) do.
   ```

## Files to Change

- `docs/agents/backend/routes.md` — Auth entry lists the index plus five parts; splitting rule
  allows a split by flow.
