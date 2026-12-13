# Create the four sub-docs

Create `docs/agents/architecture/frontend/` and move each section verbatim from
`architecture/frontend.md` into its own file. Each sub-doc starts with an `# Architecture —
Frontend → <Topic>` title, a one-line pointer back to the index
(`Part of the [Frontend architecture](../frontend.md).`), then the moved section with its
heading levels preserved as `##`/`###` (keep the original heading text so anchors stay stable).

- `auth-flow.md` — original lines 87-169: "Auth flow" and its "Login modal" subsection.
- `user-approval.md` — original lines 182-228: "User approval".
- `owner-context.md` — original lines 229-323: "Owner context (organizations)" and its
  "Permissions (organization roles)" subsection.
- `api-errors.md` — original lines 324-357: "API errors".

Fix links for the one-level-deeper location:

- Relative links `../modules/...` become `../../modules/...` (in user-approval: link to
  `modules/auth/user-approval.md`; in owner-context: links to `modules/auth/organizations.md`,
  `modules/auth/organizations.md#roles`, `modules/bank/ui.md`). Re-grep each moved block for
  `](` to catch any other relative link.
- The in-file anchor `[Permissions](#permissions-organization-roles)` inside the API errors
  section (original line ~351) now crosses files: retarget to
  `owner-context.md#permissions-organization-roles`.

Fix prose cross-references that now point to another file:

- auth-flow: `(see "API errors" below)` (original line 118) → link `[API errors](api-errors.md)`.
- auth-flow: `(see "User approval" below)` (original line 138) → link
  `[User approval](user-approval.md)`.
- api-errors: `(see "Auth flow")` (original line 340) → link `[Auth flow](auth-flow.md)`.
- "above" references inside auth-flow (lines 121, 133) refer to text within the same moved
  section and stay as-is. Line 241's "above 2147483647" is numeric, not a reference.

## Files to Change

- `docs/agents/architecture/frontend/auth-flow.md` — new
- `docs/agents/architecture/frontend/user-approval.md` — new
- `docs/agents/architecture/frontend/owner-context.md` — new
- `docs/agents/architecture/frontend/api-errors.md` — new
