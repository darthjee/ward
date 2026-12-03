# Clean up user-approval.md

First rescue the live facts, then delete the `## Reference` section (the last section of the
file) in full: the "Ported from Kerghan's user-approval flow" sentence, the Kerghan docs page
link, both Kerghan issue links, the four Kerghan commit links, the Citadel epic link and the
"Citadel adaptations" paragraph.

Add this standalone paragraph at the end of `## Configuration`, after the paragraph about
`UserApprovalConfig` and `environment-variables.md`:

```markdown
The refresh token travels in the request body and lives in `localStorage` (no cookie), there is
no default user, and env vars use the `WARD_` prefix.
```

It must not stay at the end of the file, where it would fall under `## Migration`. Add no new
heading and no origin attribution. The file must end after the `## Migration` section with a
single trailing newline.

## Files to Change
- `docs/agents/modules/auth/user-approval.md` — move the three facts into `## Configuration` and
  delete `## Reference`.
