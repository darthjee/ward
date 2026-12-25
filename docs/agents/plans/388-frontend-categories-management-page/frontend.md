# Frontend Plan: Frontend categories management page

Main plan: [plan.md](plan.md)

## Overview
A `CategoriesClient`, three pages under `components/resources/bank/categories/`, route / menu wiring and docs. No backend, proxy, dependency or cache change.

## Context
The backend routes already exist in `backend/src/bank/categories/` (#386). Paths are built with `contextPath(context, ...)`, giving `/bank/...` or `/orgs/:orgId/bank/...`.

| Method and path | Body | Success |
|---|---|---|
| `GET /bank/categories.json?archived=true\|false` | none | array ordered by name then id (any member) |
| `POST /bank/categories.json` | `{name, kind}`, both required | 201, category |
| `PATCH /bank/categories/:id.json` | partial `{name?, kind?}`, `null` rejected | 200, category |
| `POST /bank/categories/:id/archive.json` | none | 200, category |
| `POST /bank/categories/:id/unarchive.json` | none | 200, category |
| `DELETE /bank/categories/:id.json` | none | 204 |

- Category: `{id, name, kind: 'income'|'expense', archived_at, created_at, updated_at}`.
- Writes need `admin`; unknown body keys answer 400; a malformed or foreign id answers 404.
- `409 CATEGORY_NAME_TAKEN` on create, update, unarchive; `409 CATEGORY_HAS_TRANSACTIONS` on delete.
- `classifyError` turns a 409 into `{kind: 'conflict', code, message, messages}`: branch on `code`. A 403 already emits `PermissionEvents` in `ApiClient`, so the role refresh needs no page code. On `sessionExpired`, show nothing and only reset `pending`.

Paths below use `FE` = `frontend/assets/js`, `SP` = `frontend/specs/assets/js`, `BANK` = `components/resources/bank`. Each new source file gets a spec at the mirrored `SP` path with a `Spec.js` suffix.

## Steps

- [01 — Client and pure logic](frontend/01-client-and-fields.md)
- [02 — List page](frontend/02-list-page.md)
- [03 — Row actions](frontend/03-row-actions.md)
- [04 — Create and edit pages](frontend/04-form-pages.md)
- [05 — Routes, menu and page wiring](frontend/05-wiring.md)
- [06 — Documentation](frontend/06-docs.md)

## CI Checks
- `frontend`: `docker-compose run --rm ward_fe yarn coverage` (CI job: `jasmine`)
- `frontend`: `docker-compose run --rm ward_fe yarn lint` (CI job: `frontend-checks`)

## Notes
- Specs have no DOM: effects and clicks do not run under `renderToStaticMarkup`. Keep load effects, handlers and controllers as exported pure functions or classes.
- Avoid duplication (Codacy, `docs/agents/contributing.md`): reuse `useBankAccountForm`, `AccountFormInput` and `AccountFormSelect`, which are generic despite their names. The account list hook and `AccountFormController` are not reused, as the issue requires.
- Lint limits: complexity 10, 300 lines per file, depth 4. Prefer `Map` lookups over bracket access.
- Verify manually in the running app, in both the Personal and organization contexts.
