# Issue: Split oversized mail specs

## Description
Responsible agent: **backend**.

Part of epic #232 (reduce oversized backend test files). `backend/eslint.config.mjs` currently turns `max-lines` off for spec files; a later sub-issue of #232 re-enables it as a warning at 300 lines, so these files must be under the limit first.

Files in scope:

- `backend/src/mail/tests/mail.service.spec.ts` (346 lines)

## Problem
`mail.service.spec.ts` is 46 lines over the 300-line limit. About 70 of its lines are top-level static data (enabled/disabled `MailConfig`s, send params, templates, the `entryPoints` table driving the shared `describe.each`), and the remaining body mixes three groups: the shared `describe.each(entryPoints)` behaviors, `sendEmail`-only cases and `sendEmailTemplate`-only cases.

## Expected Behavior
- Every file above (and every file it was split into) is ≤ 300 lines.
- Same number of test cases before and after (compare the counts reported by the relevant jest run); any difference caused by a class split is explained in the PR.
- Coverage does not decrease.
- Lint and the full test suites pass.

## Solution
Pick whatever fits best:

- Break the spec into smaller files by behavior under test, using the existing dotted naming (`<subject>.<aspect>.spec.ts`), e.g. shared entry-point behaviors, `sendEmail` and `sendEmailTemplate` specs.
- Extract static data into `<domain>.fixtures.ts` (pattern: `backend/src/bank/tests/support/bills.fixtures.ts`) — e.g. the configs, params, templates and `entryPoints` table into `backend/src/mail/tests/support/mail.fixtures.ts`.
- Extract factories as plain TypeScript builder functions (e.g. a `makeService` / mocks builder), no new dependency.
- Extract repeated test patterns into helper functions that register `describe`/`it` blocks.
- Only when a spec is large because the class under test does too much: split the production class, with no behavior or API change.

Conventions:

- New helpers go in **new, domain-named files** in the module's own `tests/support/` folder (`backend/src/mail/tests/support/` does not exist yet and is created here), to avoid conflicts with the other #232 sub-issues running in parallel. The existing `tests/fixtures/` folder holds template directories for `template-registry` and is left as is.
- New support files are not specs, so the existing `max-lines: 300` lint rule applies to them too.
- No cross-module test helpers.
