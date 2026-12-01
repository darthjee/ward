# Issue: Linked transfers: backend migration and Transfer entity

## Description

First step of the *Linked transfers* epic (#86): the schema that links two ledger transactions of the same owner as one transfer. No route or behaviour change yet — every existing transaction stays unlinked.

## Solution

- **Migration** (one, additive, no backfill):
  - create `bank_transfers (id, created_at, updated_at)` — **no owner columns**: a transfer inherits its owner from its transactions (same pattern as `bank_bill_payments`);
  - add nullable `bank_transactions.transfer_id`, indexed, FK → `bank_transfers.id` **`ON DELETE RESTRICT`** (the service will delete the transactions first, then the transfer row; `CASCADE` is avoided so a raw transfer delete can never remove ledger rows past the reconciliation checks).
  - Write the FK addition as **raw SQL**, following the reconciliation migration precedent (`20261123120027-bank-create-reconciliations.ts`; TypeORM's `getTable` hits the missing `typeorm_metadata` table).
  - The down migration drops the column and the table (links lost, transactions kept).
- **Entity** — a resident `Transfer` entity class (`bank_transfers`), registered at boot like every bank entity so `autoLoadEntities` sees it; `Transaction` gains the nullable `transferId` mapping.
- **Bodies** — `transfer_id` is **never** accepted in transaction create / update bodies (like `reconciliationId`); sending it is the existing 400 for unknown fields.
- Module: `bank` (lazy tier), no new module, no events.

## Migration shape

Mirrors `20261123120027-bank-create-reconciliations.ts`.

- **File / class** — `backend/src/database/migrations/20261201120028-bank-create-transfers.ts`,
  `BankCreateTransfers20261201120028` (the date is indicative; only the ordering after `…027`
  matters). Registered in `backend/src/database/tests/integration/test-data-source.ts`'s migration
  list.
- **`up`**:
  1. `queryRunner.createTable` for `bank_transfers` with `idColumn()`, `createdAtColumn()`,
     `updatedAtColumn()` only (no generated column, so `createTable` is safe);
  2. one raw `ALTER TABLE`, exported as `TRANSACTIONS_TRANSFER_SQL` (like
     `TRANSACTIONS_RECONCILIATION_SQL`) so the spec can assert it:

     ```sql
     ALTER TABLE `bank_transactions`
       ADD COLUMN `transfer_id` INT NULL,
       ADD INDEX `idx_bank_transactions_transfer_id` (`transfer_id`),
       ADD CONSTRAINT `fk_bank_transactions_transfer_id` FOREIGN KEY (`transfer_id`)
         REFERENCES `bank_transfers` (`id`) ON DELETE RESTRICT
     ```

     `ON DELETE RESTRICT` is written **explicitly** (InnoDB's default `NO ACTION` behaves the
     same) to document the intent.
- **`down`** — defensive, as the precedent: drop the FK if present in
  `information_schema.TABLE_CONSTRAINTS`, the index if present in `STATISTICS`, the column if
  `hasColumn`, then `DROP TABLE IF EXISTS bank_transfers`. Links are lost; transactions survive.
- **No `skipInProduction`** — the migration is purely additive (as `…027`).
- **Unit spec** — `backend/src/database/tests/bank-create-transfers-migration.spec.ts`, mirroring
  the reconciliations migration spec: the `createTable` shape, the exported SQL (incl.
  `RESTRICT`), `down` skipping missing objects.

## Entity mapping

Follows the existing bank entities (`Reconciliation` in particular).

- **`Transfer`** — `backend/src/bank/entities/transfer.entity.ts`:

  ```ts
  @Entity('bank_transfers')
  export class Transfer {
    @PrimaryGeneratedColumn() id!: number;
    @CreateDateColumn({ name: 'created_at' }) createdAt!: Date;
    @UpdateDateColumn({ name: 'updated_at' }) updatedAt!: Date;
  }
  ```

  Docblock as `Reconciliation`'s: owns `bank_transfers`, never stores an owner (inherits it
  through its transactions), its rows link through `bank_transactions.transfer_id`.
- **`Transaction.transferId`** — a **plain column**, like `reconciliationId`:

  ```ts
  /** Nullable FK to `bank_transfers` (`ON DELETE RESTRICT`, declared in the migration only); set only by the transfer route. */
  @Column({ name: 'transfer_id', type: 'int', nullable: true })
    transferId!: number | null;
  ```

- **No TypeORM relations** (`@ManyToOne` / `@OneToMany`) — no bank entity uses them (every FK is
  a plain id column declared in the migration only), and a relation would invite implicit joins
  on the hot ledger path where #183 deliberately uses a batched query.
- **Registration** — add `Transfer` to **both** `TypeOrmModule.forFeature([...])` lists:
  `bank-routes.module.ts` (resident, so `autoLoadEntities` sees it before the `DataSource`
  starts) and `bank.module.ts` (the lazy graph's repositories), next to `Reconciliation`.
- **No repository use or service** in this issue — nothing reads or writes `Transfer` yet; #183
  adds the writer.

## Scope

### In scope

- The migration, the `Transfer` entity, `Transaction.transferId`, registration in both modules.
- **`transfer_id` in bodies — no code change**: `TransactionsController` takes bodies only through
  `@StrictBody()`, which already answers 400 on unknown fields. The work is **regression specs**
  for `transfer_id` on `POST` and `PATCH` transactions (pinning that only the transfer route can
  ever set it), plus the same assertion for `reconciliation_id`, which isn't covered yet.
- **No response leak** — `transaction-response.ts` maps fields explicitly; one assertion in
  `transaction-response.spec.ts` that a row with `transferId` set yields no `transfer_id` /
  `transfer` key (the field arrives deliberately in #183).

### Out of scope

- The `transfer` response field and the batched counterpart query → #183.
- `POST …/transfers.json`, `TransferService`, the destination resolver → #183.
- Any read of `transfer_id` in the ledger or services, pair-aware PATCH / DELETE → #184.
- Docs → #187 (nothing user-visible yet).

### Result

#182 ships a **dormant schema**: after merge and deploy, behaviour is byte-for-byte unchanged and
every row has `transfer_id = NULL`.

## Backward compatibility and deploy

Based on the existing flow: `backend/bin/server.sh` runs `migration:run:prod` on boot and fails
fast; rolling back a release does **not** revert migrations (see `docs/agents/deployment.md`).

- **Data** — purely additive: a new empty table and a nullable column with no default (existing
  rows get `NULL`), **no backfill**. Existing rows, indexes and FKs untouched; the new FK only
  constrains non-NULL values.
- **Deploy** — the migration runs before `node dist/main.js`; a failure fails the deploy and the
  previous release keeps serving on the old schema.
- **Old code on the new schema is safe** (a release rollback keeps the migration): the previous
  release doesn't map `transfer_id`, its inserts leave it `NULL`, and nothing deletes
  `bank_transfers` rows — so rolling the app back after #182 (or #183 / #184) keeps working, with
  any links created meanwhile simply ignored.
- **New code on the old schema** can't happen — the migration runs first.
- **Rollback** — `migration:revert` runs the defensive `down` (FK, index, column, then table);
  links are lost, transactions survive. Once #183 / #184 have shipped, reverting this migration
  requires reverting those releases first (their code reads `transfer_id`).
- **API / clients** — unchanged: responses, request bodies (`transfer_id` still a 400) and the
  frontend are identical.

## Testing strategy

### Unit (Jest, `yarn coverage`)

- **Migration spec** — `backend/src/database/tests/bank-create-transfers-migration.spec.ts`,
  mirroring the reconciliations one: the `createTable` call (`bank_transfers` with `id`,
  `created_at`, `updated_at`, no owner columns); `TRANSACTIONS_TRANSFER_SQL` contains the column,
  index name, FK name and **`ON DELETE RESTRICT`**; `down` drops only existing objects (mocked
  `information_schema` / `hasColumn`), then `DROP TABLE IF EXISTS`.
- **Entity specs** — `Transfer` → `bank_transfers`; `Transaction.transferId` → nullable
  `transfer_id` (following the existing entity-metadata spec style, if any).
- **Body regression specs** — `transfer_id` → 400 on `POST` and `PATCH` transactions; the same for
  `reconciliation_id`.
- **Response spec** — a row with `transferId` set yields no `transfer_id` / `transfer` key.
- **In-memory repos** — `in-memory-bank-repos.ts` accepts and stores `transferId` (default
  `null`), so later sub-issues build on it.

### Integration (real MySQL, `yarn test:integration`)

- **Free coverage** — registering the migration in `test-data-source.ts` makes
  `migrations-registry` (order) and `migrations-round-trip` (up → down → up, clean teardown) cover
  it automatically.
- **`bank-schema.integration-spec.ts` (extended)** — `bank_transfers` has exactly `id`,
  `created_at`, `updated_at`; `bank_transactions.transfer_id` is a nullable `int` with
  `idx_bank_transactions_transfer_id`; the FK's delete rule is `RESTRICT`
  (`information_schema.REFERENTIAL_CONSTRAINTS`).
- **Behaviour** — deleting a `bank_transfers` row still referenced by a transaction **fails**
  (`ER_ROW_IS_REFERENCED_2`); deleting the transactions first, then the transfer, succeeds;
  inserting a transaction with a non-existent `transfer_id` fails.
- **Ledger unchanged** — no new ledger test: the existing `ledger.integration-spec.ts` and
  `reconciliation.integration-spec.ts`, passing unchanged on the migrated schema, are the
  regression check.

## Performance and memory footprint

### `ALTER TABLE bank_transactions`

- Alone, `ADD COLUMN … NULL` could be `INSTANT` and `ADD INDEX` is `INPLACE`, but **`ADD FOREIGN
  KEY` with `foreign_key_checks=1` forces `ALGORITHM=COPY`** — a table rebuild that blocks writes
  to `bank_transactions` while it runs; in one combined `ALTER` the whole statement is a COPY
  (as the reconciliation migration `…027` already did).
- **Accepted, explicitly** — `bank_transactions` holds thousands to tens of thousands of rows, so
  the copy takes well under a second to a few seconds, and it runs on boot before the server
  accepts traffic.
- **Rejected** — splitting into INSTANT column + INPLACE index + FK under `SET
  foreign_key_checks=0` (INPLACE, safe since every value is `NULL`): more moving parts and a
  session flag in a migration to save a sub-second rebuild. Revisit only if the table grows by
  orders of magnitude.

### Steady state

- **Index** — one `INT` secondary index: a small per-insert / update cost and a few bytes per row;
  nothing reads it until #183 / #184.
- **FK check** — only on a non-NULL `transfer_id`; ordinary transactions pay nothing beyond the
  NULL check.
- **`bank_transfers`** — empty until #183, then three columns per transfer.

### Memory (Render free tier, 512 MB)

No runtime code beyond one entity class in the resident metadata, no new dependency, nothing
loaded in memory — effectively zero.

## Edge cases

| # | Case | Outcome |
|---|---|---|
| 1 | **Migration fails halfway** (table created, `ALTER` fails) | The single `ALTER` is **atomic** in MySQL 8 (InnoDB atomic DDL); the migration isn't recorded, so the next boot retries, and `createTable(…, true)` (if-not-exists, as the precedent) makes the retry safe |
| 2 | **Cascades reaching `bank_transfers`** | None: no FK points *from* `bank_transfers`, the only FK *to* it is `RESTRICT`, and `bank_transactions.account_id` is `RESTRICT` too — no account / owner delete can cascade away half a pair |
| 3 | **Orphan `bank_transfers` rows** (no transactions) | Only from a writer bug in #183 / #184 — harmless empty rows; #184's delete order (transactions, then transfer, in one DB transaction) prevents them. No cleanup job |
| 4 | **Migration timestamp collision** (another branch adds `…028`) | `migrations-registry.integration-spec.ts` fails on the duplicate / disorder; whoever merges second renumbers |
| 5 | **Integration DB reset** | `resetDatabase` drops every table under `FOREIGN_KEY_CHECKS = 0` — no helper change needed |
| 6 | **In-memory e2e repos** | `transferId` defaults to `null`; every existing e2e spec passes unchanged |

## Owning module, data sensitivity and caching

- **Module** — `bank`, lazy tier; no new module; the table fits the `bank_` prefix. Resident: the
  `Transfer` entity in `bank-routes.module.ts`'s `forFeature`; lazy: the same in `bank.module.ts`'s
  (no service yet). The migration lives in `backend/src/database/migrations/`. No events, no new
  DI dependency.
- **Agent** — `backend` (migration, entity, registration, specs).
- **Data sensitivity** — `bank_transfers` holds only an id and timestamps (no amounts, owner or
  personal data); the financial data stays in `bank_transactions` under the module's existing
  ownership rules. `transfer_id` is never accepted in bodies nor returned in responses (pinned by
  specs). No logging change.
- **Caching** — none: no new route, so no cache class, no invalidation, no Navi change; nothing
  for the cache agent to review.
