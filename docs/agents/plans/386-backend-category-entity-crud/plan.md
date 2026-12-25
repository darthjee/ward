# Plan: Backend: Category entity, CRUD, archive and guarded delete

Issue: [386-backend-category-entity-crud.md](../../issues/386-backend-category-entity-crud.md)

## Overview
Add the `Category` entity (`bank_categories`) to the Bank module with owner-scoped CRUD,
archive/unarchive and a guarded hard delete, plus the unexposed `bank_transactions.category_id`
column and FK, and document it.

See [backend.md](backend.md) for the full plan.
