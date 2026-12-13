# Update docs referencing the old paths

- `docs/agents/modules/mail.md`, `## Testing` section: change each `mail/tests/<file>.spec.ts`
  entry to `backend/tests/mail/<file>.spec.ts`. Change the `tests/fixtures/` reference to
  `backend/tests/mail/fixtures/`. The section lists only 6 of the specs today, so add one line
  each for the missing ones (`mail.service.send-email.spec.ts`,
  `mail.service.send-email-template.spec.ts`, if they aren't already covered by the
  `mail.service.spec.ts` entry). Each line should briefly say what the spec covers. Mention that
  the specs share `backend/tests/mail/support/` (service setup + fixtures).
- `.claude/agents/backend.md`, "Tests (Jest)" note (around line 147): change "so far only
  `health`" to list `health` and `mail`.

## Files to Change
- `docs/agents/modules/mail.md` — update test paths and the fixtures location
- `.claude/agents/backend.md` — list `mail` among the modules already moved to `backend/tests/`
