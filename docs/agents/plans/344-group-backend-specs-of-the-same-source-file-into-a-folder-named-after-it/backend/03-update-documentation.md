# Update the documentation

**`contributing.md`**, "Tests mirror the source":

- Remove the "Transitional state" bullet, which links to #344.
- Extend "Several specs for one source file" with the matching rule:
  - A spec belongs to the source file it is named after (`<file>[.<topic>].<kind>.ts`) in the same mirrored folder; when several match, the longest name wins.
  - An integration spec may also drop the type suffix when it calls that file's class directly, such as `ledger.integration-spec.ts` for `ledger.query.ts`.
  - Specs named after a route or a behavior stay in the concern folder.

**`modules/auth.md`**, Tests section:

- Update the paths of moved specs: `session.service.spec.ts`, `session.service.integration-spec.ts`, `auth.controller.{session-gate,user-status,login,guard}.e2e-spec.ts`, `auth.service.*.spec.ts`, `admin.service.spec.ts`, `admin.controller.e2e-spec.ts` and `admin.controller.review.e2e-spec.ts`.
- Replace "They stay at the root, as they test the root `auth.service.ts`" with a sentence saying they live in `tests/auth/auth.service/`, the folder of the root `auth.service.ts`.
- Mention the per-source-file folders, linking to the general convention.
- Keep the paths of files that did not move: `session-status.service.spec.ts`, `token-rotation.integration-spec.ts`, `sessions/auth.controller.refresh-logout*`, `user-approval.config.spec.ts` and the root `*.e2e-test-support.ts` files.

**`modules/bank.md`**, Tests section:

- Add a bullet about the per-source-file folders, with an example such as `transactions/ledger.query/`, linking to the general convention.
- Adjust the "Integration specs" bullet: they live in the concern folders, or in the source file's folder when it has one.

**`architecture/backend.md`**, Testing section: the sentence saying a module's integration specs go in `tests/<module>/<concern>/` becomes incomplete. Add "or in the source file's folder inside it", linking to `contributing.md`. The issue does not list this file, but the sentence would otherwise contradict the new layout.

## Files to Change
- `docs/agents/contributing.md` — remove the transitional note, add the matching rule
- `docs/agents/modules/auth.md` — moved paths, `auth.service` sentence, folder convention
- `docs/agents/modules/bank.md` — per-source-file folders
- `docs/agents/architecture/backend.md` — location of integration specs
