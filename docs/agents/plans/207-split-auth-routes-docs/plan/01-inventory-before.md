# Record the inventory before the split

Before touching any file, extract every `(method, path)` pair from the current page and save
the sorted list for the PR description and the step 07 comparison. Endpoint headings today are
`### \`METHOD /path\``:

```bash
grep -ohE '^#{2,3} `(GET|POST|PUT|PATCH|DELETE) [^`]+`' docs/agents/backend/routes/auth.md \
  | sed -E 's/^#+ `//; s/`$//' | sort > <scratchpad>/auth-before.txt
wc -l <scratchpad>/auth-before.txt   # expect 18
```

(Use the session's scratchpad directory, not the repo, for the list.) Expect exactly 18
entries, no duplicates (`sort | uniq -d` prints nothing).

## Files to Change

- None (read-only; output kept in the scratchpad and pasted into the PR description).
