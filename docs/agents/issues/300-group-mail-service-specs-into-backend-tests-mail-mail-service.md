## Description

Spun off from #289. The project-wide goal is for each module's tests to mirror its source tree: `backend/tests/<module>/<concern>/` ↔ `backend/src/<module>/<concern>/`.

The mail specs were already moved out of `src/` by #256: the 8 specs, `fixtures/` and `support/` are in `backend/tests/mail/`. What remains is the layout inside that folder. Three of the specs (`mail.service.spec.ts`, `mail.service.send-email.spec.ts` and `mail.service.send-email-template.spec.ts`) test the same source file, `mail.service.ts`, and sit flat among the others.

## Solution

### Source layout

`backend/src/mail/` stays flat. It has only 7 source files, and `contributing.md` allows small modules to stay flat.

### Convention: one folder per source file with several specs

- When a source file has two or more specs, they go in a folder named after it: `tests/<module>/[<concern>/]<file>/`.
- The folder name is the exact source file name without `.ts` (for example `mail.service/`).
- The spec file names do not change.
- A source file with a single spec gets no folder.
- Every spec kind counts (unit, e2e and integration), but only specs that belong in the same test folder. An e2e spec placed in another concern's folder, because of the route it drives, stays there.
- Shared helpers stay in `support/`, even when only one source file's specs use them.

### Changes

1. Move the three `mail.service*` specs to `backend/tests/mail/mail.service/` and update their relative imports. All other specs, `fixtures/` and `support/` stay where they are:

   ```text
   backend/tests/mail/
     mail.service/
       mail.service.spec.ts
       mail.service.send-email.spec.ts
       mail.service.send-email-template.spec.ts
     mail.config.spec.ts
     mail.method.spec.ts
     render-template.spec.ts
     template-registry.spec.ts
     password-recovery.template.spec.ts
     fixtures/
     support/
   ```

2. Add the convention to the "Tests mirror the source" rule in `docs/agents/contributing.md`, with `mail.service/` as the example. Note that the other modules are tolerated in the old layout until #344 lands.
3. Update the "Testing" section of `docs/agents/modules/mail.md` with the new layout and paths.

## Out of scope

- Splitting `backend/src/mail/` into concern sub-folders.
- Applying the convention to `auth`, `bank` and `core`: tracked in #344.
- Any change to `backend/src/`, the mail fixtures or the shared helpers.

## Alternatives considered

- **Split `src/mail/` into concern folders** (such as `templating/`, `methods/` and `config/`): rejected, because most folders would hold one or two files. Reconsider it when a second send method is added or templating grows.
- **Leave the specs flat:** rejected, because nothing but the file-name prefix shows that the three specs cover one source file.
- **Shorten the names inside the folder** (`mail.service/send-email.spec.ts`): rejected, because full names are easier to search for and keep the change a pure move.
- **Apply the rule to every module here:** rejected in favor of #344, to keep this PR small.

## Edge cases and compatibility

- Jest, TypeScript and ESLint need no config change: their existing globs already cover nested folders under `tests/`.
- Only relative imports change: `./support/...` becomes `../support/...`, and `../../src/mail/...` becomes `../../../src/mail/...`.
- No other code imports these specs, and only `docs/agents/modules/mail.md` refers to their paths.

## Acceptance criteria

- The three `mail.service*` specs are in `backend/tests/mail/mail.service/`, with unchanged names.
- The unit suite passes with the same spec-file and test counts as before.
- Lint and typecheck pass.
- `docs/agents/contributing.md` states the convention, and `docs/agents/modules/mail.md` describes the new layout.
- The diff contains only renames, import-path updates and documentation.

## Notes

- Owning module: `mail`. Responsible agent: **backend** (the documentation edits are part of the same change).
- This is a single issue, not an Epic.
- #344 depends on this issue.
