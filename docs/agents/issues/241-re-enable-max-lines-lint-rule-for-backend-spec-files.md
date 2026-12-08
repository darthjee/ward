# Issue: Re-enable max-lines lint rule for backend spec files

## Description
Final sub-issue of epic #232 (reduce oversized backend test files). Responsible agent: **backend**.

Now that every backend spec file is at most 300 lines, re-enable the `max-lines` lint rule for spec files so they cannot grow back.

All eight blocking sub-issues (#233–#240) are closed. As of 2026-12-08 no `*.spec.ts`, `*.e2e-spec.ts` or `*.integration-spec.ts` file under `backend/src` exceeds 300 lines (largest: `bank-schema.provider-bills.integration-spec.ts` at 299).

## Problem
In `backend/eslint.config.mjs`, the override block for `**/*.spec.ts`, `**/*.e2e-spec.ts` and `**/*.integration-spec.ts` disables the rule:

```js
rules: {
  // Test doubles/fixtures legitimately grow past the source file limit.
  'max-lines': 'off',
},
```

With the rule off, spec files can silently grow past 300 lines again, undoing the work of epic #232.

## Expected Behavior
- Spec files are subject to the same `max-lines` limit as source files (`warn`, max 300).
- `npm run lint` in `backend/` reports **no** `max-lines` warnings on spec files.

## Solution
- In the spec override block of `backend/eslint.config.mjs`, remove the `'max-lines': 'off'` entry and its comment. Since that is the block's only rule, remove the whole `rules` key; the block keeps only its `languageOptions` (jest globals). Spec files then inherit `'max-lines': ['warn', { max: 300 }]` from the `**/*.ts` block, so the limit lives in a single place.
- Run `npm run lint` in `backend/` and confirm there are no `max-lines` warnings.
- If any spec over 300 lines was added since the epic started, split it in this issue as well, following the conventions used in #233–#240.

## Benefits
- Keeps backend spec files small and focused, preventing regression of epic #232.
- A single source of truth for the `max-lines` limit across source and spec files.
