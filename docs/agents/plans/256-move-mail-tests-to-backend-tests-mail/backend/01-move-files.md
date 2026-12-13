# Move the files with git mv

Move the whole `backend/src/mail/tests/` tree to `backend/tests/mail/` with `git mv`, so history
follows the files and the subtree is preserved:

```bash
git mv backend/src/mail/tests backend/tests/mail
```

Expected result (18 files):
- Specs, at the top level of `backend/tests/mail/`: `mail.config.spec.ts`,
  `mail.method.spec.ts`, `mail.service.spec.ts`, `mail.service.send-email.spec.ts`,
  `mail.service.send-email-template.spec.ts`, `render-template.spec.ts`,
  `template-registry.spec.ts`, `password-recovery.template.spec.ts`. (The exploration counted 7
  specs. Confirm the exact count from `git mv` output before and after.)
- `support/mail-service-setup.ts` and `support/mail.fixtures.ts`.
- `fixtures/templates-broken/broken/subject.txt`, `fixtures/templates-empty/.gitkeep`,
  `fixtures/templates-missing-subject/no-subject/body.txt`,
  `fixtures/templates-ok/full/{body.html,body.txt,subject.txt}`,
  `fixtures/templates-ok/text-only/{body.txt,subject.txt}`.

Make sure `templates-empty/.gitkeep` comes along, so the empty-directory branch still has its
directory. Make sure `backend/src/mail/tests/` no longer exists afterwards. Leave the production
templates in `backend/src/mail/templates/`.

## Files to Change
- `backend/src/mail/tests/**` → `backend/tests/mail/**` — moved, content unchanged in this step
