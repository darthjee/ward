# Plan: Re-enable max-lines lint rule for backend spec files

Issue: [241-re-enable-max-lines-lint-rule-for-backend-spec-files.md](../../issues/241-re-enable-max-lines-lint-rule-for-backend-spec-files.md)

## Overview
Remove the `'max-lines': 'off'` override for backend spec files in `backend/eslint.config.mjs`. Spec files then inherit the `**/*.ts` limit (`warn`, max 300), which closes epic #232. Only the `backend` agent has work.

See [backend.md](backend.md) for the full plan.
