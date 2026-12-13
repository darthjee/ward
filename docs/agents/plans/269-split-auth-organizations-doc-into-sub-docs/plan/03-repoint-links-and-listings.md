# Repoint links and doc-tree listings

Update every reference to moved content, and add the new sub-docs to the doc-tree listings.

**Anchor links to moved sections**

- `docs/agents/architecture/backend.md:173`: `../modules/auth/organizations.md#owner-context-mechanism`
  becomes `../modules/auth/organizations/owner-context.md#owner-context-mechanism`.
- `docs/agents/modules/bank.md:88`: `auth/organizations.md#owner-context-mechanism` becomes
  `auth/organizations/owner-context.md#owner-context-mechanism`.
- `docs/agents/architecture/security.md:10`: `../modules/auth/organizations.md#security-rules`
  becomes `../modules/auth/organizations/security.md#security-rules`.

**Agent definitions (prose references)**

- `.claude/agents/data-access.md:65` and `.github/agents/data-access.agent.md:65`: the
  reference to the section *`data-access` checks for user-or-organization-owned modules*
  becomes `docs/agents/modules/auth/organizations/security.md`.
- `.claude/agents/data-access.md:88`: "*Roles* and *Security rules*". Point *Roles* at
  `organizations.md` and *Security rules* at `organizations/security.md`.
- `.claude/agents/security.md:41`: same split as above (*Roles* in `organizations.md`,
  *Security rules* in `organizations/security.md`).

**Doc-tree listings**

- `docs/agents/index.md` (around line 21): nest `Owner context` and `Security` entries under
  `Organizations`, following the existing `Transfers` → `Model` nesting.
- `docs/agents/summary.md` (around line 42): mention the two sub-docs in the Organizations
  entry. Its `OwnerContextGuard` / `data-access` checks wording now lives in the sub-docs.
- `docs/agents/folder-structure.md:86`: change `auth/organizations.md` to
  `auth/organizations.md` with `organizations/owner-context.md`, `organizations/security.md`,
  matching the `bills.md with bills/...` style.
- `docs/agents/folder-structure.md:31`: the owner-context pointer
  `docs/agents/modules/auth/organizations.md` becomes
  `docs/agents/modules/auth/organizations/owner-context.md`.
- `AGENTS.md:38`: optional. It links the Organizations page only as an example of an
  `auth/` concern page, so it can stay as is.

**Verification**

- `wc -l` on the index and both sub-docs: each under 300.
- Grep for `organizations.md#(active-context|owner-context-mechanism|security-rules|data-access-checks|edge-cases)`
  outside `docs/agents/issues/` and `docs/agents/plans/`. It should return no hits.
- Check that every relative link in the three files resolves to an existing file. For
  example, extract the `](...)` targets and test each with `test -f` from the file's directory.
- Compare the section headings of the original against the union of index + sub-docs. Every
  heading must appear exactly once.

## Files to Change

- `docs/agents/architecture/backend.md`: repoint `#owner-context-mechanism`.
- `docs/agents/modules/bank.md`: repoint `#owner-context-mechanism`.
- `docs/agents/architecture/security.md`: repoint `#security-rules`.
- `.claude/agents/data-access.md`: point the section references at the sub-doc.
- `.github/agents/data-access.agent.md`: same as the `.claude` copy.
- `.claude/agents/security.md`: point *Security rules* at the sub-doc.
- `docs/agents/index.md`: add the sub-doc entries.
- `docs/agents/summary.md`: mention the sub-docs.
- `docs/agents/folder-structure.md`: list the sub-docs and repoint the owner-context pointer.
