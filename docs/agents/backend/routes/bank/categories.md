# Routes — Bank → Categories

[Routes — Bank](../bank.md) holds the base paths, shared rules and minimum role. The rules are in
[Bank — Categories](../../../modules/bank/categories.md). `CategoriesController`.

## Category response

```json
{
  "id": 3, "name": "Groceries", "kind": "expense", "archived_at": null,
  "created_at": "2026-12-25T10:00:00.000Z", "updated_at": "2026-12-25T10:00:00.000Z"
}
```

Owner fields are never returned.

## Endpoints

| Method | Route | Body | Success | Errors | Cache class |
|---|---|---|---|---|---|
| GET | `<base>/categories.json?archived=false` | — | `200` list sorted by name, then id, not paginated; `archived=true` also lists archived ones | `400` invalid `archived` | `user-scoped` |
| POST | `<base>/categories.json` | `name`, `kind` | `201` category | `400`; `409 CATEGORY_NAME_TAKEN` | `never` |
| PATCH | `<base>/categories/:categoryId.json` | `name`, `kind` (both optional) | `200` category | `400`; `404`; `409 CATEGORY_NAME_TAKEN` | `never` |
| DELETE | `<base>/categories/:categoryId.json` | — | `204` | `404`; `409 CATEGORY_HAS_TRANSACTIONS` | `never` |
| POST | `<base>/categories/:categoryId/archive.json` | — | `200` category (idempotent) | `404` | `never` |
| POST | `<base>/categories/:categoryId/unarchive.json` | — | `200` category (idempotent) | `404`; `409 CATEGORY_NAME_TAKEN` | `never` |

- A category is assigned through the `category_id` field of the
  [transaction routes](transactions.md), where a bad id answers `422 CATEGORY_NOT_FOUND`.
- There is no `GET <base>/categories/:categoryId.json`: clients read from the list.
- `name` is trimmed, non-blank and at most 255 characters; `kind` is `income` or `expense`.
- `null` and unknown fields (owner fields, ids, `archived_at`) answer `400`.
