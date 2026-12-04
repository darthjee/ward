# Extract shared helpers
Create the shared fixtures that two or more of the new files will consume. Each helper takes the `DataSource` as its first argument, and there is no module-level state.

1. **`indexColumns` into `schema-inspection.ts`.**
   - Move `indexColumns(ds: DataSource, table: string, index: string): Promise<string[]>` (spec L101-108) next to `indexNames`, and export it.
   - Add JSDoc in the same style as the other exports, with `@param` and `@returns` descriptions.
2. **New `support/bank-seed.ts`.**
   - Create the new folder `backend/src/database/tests/integration/support/` with `bank-seed.ts` inside.
   - It exports:
     - the table-name constants `ACCOUNTS`, `DEBT_DETAILS`, `PROVIDER_EXPENSE_DETAILS`, `BILLS`, `OLD_BILLS`, `BILL_PAYMENTS`, with their values copied verbatim from spec L7-22;
     - `interface Owner` (L15-18);
     - `insertAccount(ds, owner, name, archived = false)` (L35-42);
     - `insertBill(ds, providerId, payingId = null)` (L69-75);
     - `insertPayment(ds, fields)` (L77-85).
   - Copy the bodies verbatim and add JSDoc to each exported function.
   - Use `import type { DataSource } from 'typeorm'`.

The original spec stays in place during this step. It is deleted in step 05.

## Files to Change
- `backend/src/database/tests/integration/schema-inspection.ts` — add exported `indexColumns` with JSDoc
- `backend/src/database/tests/integration/support/bank-seed.ts` — new; shared table constants, `Owner`, `insertAccount`, `insertBill`, `insertPayment`
