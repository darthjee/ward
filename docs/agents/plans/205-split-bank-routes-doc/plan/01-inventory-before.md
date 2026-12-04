# Record the route inventory before the split

Before touching any file, extract every `(method, path)` pair from the current
`docs/agents/backend/routes/bank.md` and keep the sorted list (scratchpad file and, later, the
PR description). This is the baseline the post-split inventory must match exactly.

Suggested extraction (route table rows start with `| GET|POST|PATCH|PUT|DELETE |`):

```bash
grep -hE '^\| (GET|POST|PATCH|PUT|DELETE) \|' docs/agents/backend/routes/bank.md \
  | awk -F'|' '{gsub(/ /,"",$2); gsub(/^ +| +$/,"",$3); print $2" "$3}' | sort
```

Note that the `## Minimum role` table also has method/route rows (with relative paths and a
role column). Those rows stay in the index, so either keep them in both inventories or filter
them out of both — the point is the same filter before and after. Keep a separate list
restricted to the controller tables (rows whose path starts with `` `<base>/ ``) to prove that
each endpoint row lands in exactly one part.

## Files to Change

- None (read-only; output goes to the scratchpad and the PR description).
