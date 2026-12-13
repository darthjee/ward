# Slim the index doc

Remove the moved sections from `docs/agents/modules/auth/organizations.md`: Active context,
Owner-context mechanism, Security rules and Edge cases. Keep the intro, "Related pages",
Summary, Entities, Roles, Membership and ownership, Data ownership and Deferred unchanged.

Add a `## Sub-docs` list, in the style of `modules/bank/bills.md`. Place it right after the
"Related pages" list, or right before Deferred.

```markdown
## Sub-docs

- [Owner context](organizations/owner-context.md) — the active context in the URL and the
  owner-context mechanism (`OwnerContextGuard`, `@OwnerScopedController()`,
  `@CurrentOwner()`, `ownerWhere()`).
- [Security](organizations/security.md) — security rules, the `data-access` checks for
  user-or-organization-owned modules, and edge cases.
```

The Summary bullet "The **active context** ... lives in the URL." should link to
`organizations/owner-context.md#active-context`, because that section no longer lives on this
page. Any other remaining in-page text that points at a moved section ("see Security rules",
"see below") must link to the sub-doc as well.

Confirm the result is under 300 lines (about 155 expected).

## Files to Change

- `docs/agents/modules/auth/organizations.md`: drop the moved sections, add `## Sub-docs`,
  and repoint any in-page references to the moved content.
