# Model and migration

## Column

- `bank_transactions.classification`: `varchar(16)`, nullable, no default. No new index, table
  or database check constraint; the application validates the value.
- Values: `application`, `withdrawal`, `yield`, `other`.
- Rows of non-investment accounts always hold `NULL`.
- A row of an investment account holding `NULL` (written by old code between the migration and
  the deploy) reads as `other` everywhere: in responses and in calculations.
- Account `type` is immutable, so a row never changes between the two cases.

## Write paths

Every path that creates or changes a transaction row follows this table. "Investment row" means a
row of an account of type `investment`.

| Path | Classification of the investment row |
| --- | --- |
| Create a transaction | The value sent, else `other` |
| Edit a transaction | The value sent; kept when omitted |
| Create a transfer, investment destination | `application` |
| Create a transfer, investment source | `withdrawal` |
| Link or unlink two rows | Unchanged |
| Mirrored edit of a linked row | The counterpart's value is unchanged |

- A transfer between two investment accounts sets both, as above. The transfer request body gains
  no field.
- Bill payments never write to an investment account, so that path leaves `NULL`.
- The server does not tie the sign of the amount to the classification. A negative
  `application` is accepted.
- The shortcuts are frontend only; see [ui.md](ui.md).

## Legacy migration

One migration in `database/migrations/`, sorted after the latest existing one:

1. Add the column.
2. Backfill every row of every investment account, archived ones included, whatever its date:

| Description, ignoring letter case only | Classification |
| --- | --- |
| `Application` | `application` |
| `Withdrawal` | `withdrawal` |
| `Yield` | `yield` |
| anything else | `other` |

Constraints:

- The comparison must ignore case and nothing else. The default collation
  (`utf8mb4_0900_ai_ci`) also ignores accents, so compare explicitly, for example
  `LOWER(description) COLLATE utf8mb4_0900_bin IN (...)`. Do not use `utf8mb4_bin`, which
  ignores trailing spaces. Accented or space-padded variants map to `other`.
- Never infer from the sign of the amount, the notes or free text.
- Keep `updated_at` unchanged (`SET ... , updated_at = updated_at`).
- The migration is safe to run again after a partial failure (guard the column through
  `information_schema`, and backfill only `NULL` rows), following the existing data
  migrations.
- `down` drops the column; classifications are lost.

Consequences, stated on purpose:

- Legacy transfer rows ("Transfer to/from ...") become `other`, and rows linked by hand keep
  what they had. Money moved that way counts as gain, not as a cash flow, until the user
  reclassifies it by editing the row.
- A legacy transfer whose user-typed description is exactly one of the three words maps to it.

## Reference

- [Bank: transactions](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/transactions.md)
- [Bank: transfers](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/transfers.md)
- [Epic #92](https://github.com/darthjee/ward/issues/92)

## Required tests

See [Migration and write paths](testing.md#migration-and-write-paths).
