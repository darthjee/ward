# Slim the index doc

Remove the four moved sections from `docs/agents/architecture/frontend.md`, keeping the intro,
"Stack", "Directory layout (current)", "Display locale" and "No Vite proxy to the backend" in
their original order and wording.

- Intro: change `(see "Auth flow" below)` to a link,
  `(see [Auth flow](frontend/auth-flow.md))`.
- Add a `## Sub-docs` section (after the intro/Stack or right before "No Vite proxy", matching
  the style of `modules/bank/bills.md` / `modules/bank/ui.md`) listing the four files with a
  one-line summary each:
  - [Auth flow](frontend/auth-flow.md) — session recovery, `401` handling, login modal
  - [User approval](frontend/user-approval.md) — pending state and awaiting-approval UI
  - [Owner context](frontend/owner-context.md) — organization switcher, `/orgs/<seg>` routing,
    role-based permissions
  - [API errors](frontend/api-errors.md) — error classification and `sessionExpired`
- Check the remaining sections for any "below"/"above" reference to a moved section and turn it
  into a link (none expected beyond the intro).

Target: about 120 lines.

## Files to Change

- `docs/agents/architecture/frontend.md` — reduced to index + kept sections + sub-doc list
