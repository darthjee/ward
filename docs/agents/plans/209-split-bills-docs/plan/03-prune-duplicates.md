# Prune the duplicated check order and calendar range

Commit 2 — the only commit that deletes text. Both blocks now live in
`docs/agents/modules/bank/bills/payments.md`.

1. **Check order** paragraph (end of `## Paying, skipping and undoing`, originally lines
   307–308: "path 404, then body 400, then the paying-account 422, then the 409") → replace
   with exactly one line, e.g.:
   `**Check order** on pay / skip: see [Routes — Bank → Bills → Pay, skip and undo](../../../backend/routes/bank/bills.md#pay-skip-and-undo) ([provider bills](../../../backend/routes/bank/provider-bills.md) add the `:dueDate` 404).`
   Keep the following "Linked transfers (#86)" paragraph.
2. **Calendar range** bullet (last bullet of `## Validation`, originally lines 328–329) →
   replace with one bullet line, e.g.:
   `- **Calendar range** — see [Routes — Bank → Calendar](../../../backend/routes/bank/calendar.md).`

Leave the rest of `## Validation` intact (path-id uniform 404, `422 ACCOUNT_NOT_FOUND`,
`CURRENCY_MISMATCH`, payment body). The "366-day" mentions in `## Occurrence shape` and
`## Owning module` are caps / performance statements, not the validation rule — keep them.

## Files to Change

- `docs/agents/modules/bank/bills/payments.md` — two blocks replaced by link lines.
