# Move the sources and fix source imports

Use `git mv` so each file shows up as a rename:

```
git mv backend/src/bank/accountant.controller.ts      backend/src/bank/accountant/
git mv backend/src/bank/accountant.service.ts         backend/src/bank/accountant/
git mv backend/src/bank/accountant-charges.query.ts   backend/src/bank/accountant/
git mv backend/src/bank/dto/accountant-charges-query.dto.ts backend/src/bank/accountant/dto/
git mv backend/src/bank/dto/mark-charges.dto.ts       backend/src/bank/accountant/dto/
```

Then rewrite the relative imports. Imports between the moved files (`./accountant.service.js`, `./accountant-charges.query.js`, `./dto/accountant-charges-query.dto.js`, `./dto/mark-charges.dto.js`) stay unchanged. Keep each `import type` as `import type`.

- `accountant/accountant.controller.ts`:
  - `./bank-module.loader.js` → `../bank-module.loader.js`
  - Each of the seven `../core/cache/*` and `../core/owner/*` imports, and `../core/validation/strict-validation.pipe.js`, gains one `../`.
- `accountant/accountant.service.ts`:
  - `./currency.js` → `../currency.js`
  - `./entities/transaction.entity.js` → `../entities/transaction.entity.js`
  - `./transaction-response.js` → `../transaction-response.js`
  - `../core/owner/owner-context.js` → `../../core/owner/owner-context.js`
  - `../core/validation/parse-id.js` → `../../core/validation/parse-id.js`
- `accountant/accountant-charges.query.ts`:
  - `./entities/transaction.entity.js` → `../entities/transaction.entity.js`
  - `../core/owner/owner-context.js` → `../../core/owner/owner-context.js`
- `accountant/dto/accountant-charges-query.dto.ts`:
  - `./field-validators.js` → `../../dto/field-validators.js`
  - `../../core/http/error-codes.js` → `../../../core/http/error-codes.js`
- `accountant/dto/mark-charges.dto.ts`:
  - `../../core/validation/parse-id.js` → `../../../core/validation/parse-id.js`

Update the importers that stay at the Bank root:

- `bank-routes.module.ts:3`: `./accountant.controller.js` → `./accountant/accountant.controller.js`
- `bank-module.loader.ts:3`: `import type … './accountant.service.js'` → `./accountant/accountant.service.js`. It stays `import type`.
- `bank.module.ts`:
  - Lines 12 and 13: `./accountant-charges.query.js` → `./accountant/accountant-charges.query.js` and `./accountant.service.js` → `./accountant/accountant.service.js`
  - Line 56, the re-export: `export { AccountantService } from './accountant/accountant.service.js';`

Afterwards, `backend/src/bank/` must contain no flat `accountant*.ts` file, and `backend/src/bank/dto/` must contain neither of the two DTOs.

## Files to Change
- `backend/src/bank/accountant/accountant.controller.ts`: moved; relative imports rewritten
- `backend/src/bank/accountant/accountant.service.ts`: moved; relative imports rewritten
- `backend/src/bank/accountant/accountant-charges.query.ts`: moved; relative imports rewritten
- `backend/src/bank/accountant/dto/accountant-charges-query.dto.ts`: moved; relative imports rewritten
- `backend/src/bank/accountant/dto/mark-charges.dto.ts`: moved; relative import rewritten
- `backend/src/bank/bank-routes.module.ts`: controller import path
- `backend/src/bank/bank-module.loader.ts`: `AccountantService` type import path
- `backend/src/bank/bank.module.ts`: two imports and one re-export
