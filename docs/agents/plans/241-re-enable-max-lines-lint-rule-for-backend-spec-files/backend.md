# Backend Plan: Re-enable max-lines lint rule for backend spec files

Main plan: [plan.md](plan.md)

## Overview
Re-enable `max-lines` for `**/*.spec.ts`, `**/*.e2e-spec.ts` and `**/*.integration-spec.ts` by deleting the override that turns it off. The limit then lives in one place, the `**/*.ts` block.

## Context
This is the final sub-issue of epic #232. Sub-issues #233–#240 split every oversized backend spec, so no spec file under `backend/src` is over 300 lines now. The largest is `backend/src/database/tests/integration/bank-schema.provider-bills.integration-spec.ts` at 299 lines. The spec override block (around lines 159–170 of `backend/eslint.config.mjs`) still has:

```js
rules: {
  // Test doubles/fixtures legitimately grow past the source file limit.
  'max-lines': 'off',
},
```

The `**/*.ts` block sets `'max-lines': ['warn', { max: 300 }]` with no skip options, so blank lines and comments count, and `wc -l` matches ESLint's count. No other config block and no inline `eslint-disable` touches `max-lines`.

## Implementation Steps

### Step 1 — Remove the spec-file max-lines override
In the spec override block of `backend/eslint.config.mjs`, delete the whole `rules` key, including the comment and the `'max-lines': 'off'` entry, since it is the block's only rule. Keep `files` and `languageOptions` (the `globals.jest` spread) as they are. Spec files then inherit `'max-lines': ['warn', { max: 300 }]` from the `**/*.ts` block.

### Step 2 — Verify lint, and split any regressed spec
Run `docker-compose run --rm ward_tests yarn lint` and check that it reports no `max-lines` warnings on spec files. If a spec over 300 lines was added after this plan was written, split it in this issue. Follow the conventions from #233–#240: split by concern into sibling files named `<subject>.<concern>.spec.ts` in the same `tests/` folder, and move shared setup into helpers where needed. Then re-run lint and the affected test suite with `docker-compose run --rm ward_tests yarn test`.

## Files to Change
- `backend/eslint.config.mjs` — remove the `rules` key (`'max-lines': 'off'`) from the spec-file override block.
- Any spec file over 300 lines at implementation time (none expected) — split per the epic #232 conventions.

## CI Checks
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn test` (CI job: the backend test job in `.circleci/config.yml`), needed only if a spec is split in Step 2

## Notes
- `max-lines` is `warn`, and the `lint` script (`eslint src`) does not pass `--max-warnings`. CI therefore won't fail if a spec goes over 300 lines; only the lint output shows it. Making the limit blocking (for example `--max-warnings 0`, or `error`) is out of scope here and would be a separate decision.
- `bank-schema.provider-bills.integration-spec.ts` is at 299 lines, so even small additions will trigger the warning. That is expected.
- Never run `yarn`/`npm` on the host. Always go through `docker-compose run`.
