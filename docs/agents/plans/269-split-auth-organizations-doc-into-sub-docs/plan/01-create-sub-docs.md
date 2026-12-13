# Create the sub-docs

Create the folder `docs/agents/modules/auth/organizations/` with two files. Move the sections
into them verbatim from `docs/agents/modules/auth/organizations.md`.

**`owner-context.md`**

- Title `# Organizations — Owner context`, then a one-line back-link, for example "Part of
  [Organizations](../organizations.md) in the [Auth module](../../auth.md)."
- `## Active context` (original lines 109–123).
- `## Owner-context mechanism` (original lines 151–211).

**`security.md`**

- Title `# Organizations — Security`, plus the same style of back-link.
- `## Security rules` (original lines 212–274), including the subsection
  `### \`data-access\` checks for user-or-organization-owned modules`.
- `## Edge cases` (original lines 275–297).

Fix relative links for the extra folder level:

- `../../architecture/...` becomes `../../../architecture/...`
- `../../backend/...` becomes `../../../backend/...`
- `../bank.md` becomes `../../bank.md`
- Same-page anchors that point at sections staying in the index (`#roles`,
  `#data-ownership`, `#entities`, `#membership-and-ownership`) become
  `../organizations.md#<anchor>`.
- Anchors between the two new sub-docs become `owner-context.md#...` / `security.md#...`.

Keep the heading text unchanged so the anchors keep their names.

## Files to Change

- `docs/agents/modules/auth/organizations/owner-context.md` (new): Active context and
  Owner-context mechanism.
- `docs/agents/modules/auth/organizations/security.md` (new): Security rules (with the
  `data-access` checks subsection) and Edge cases.
