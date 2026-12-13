# Rewrite relative specifiers
Add exactly one `../` to every relative specifier in the 20 moved files, and only in those files.
Use a single mechanical sed and run it inside the container, where GNU sed is available:

```bash
docker-compose run --rm --no-deps ward_tests sh -c \
  "sed -i -E \"s#'\\.\\./#'../../#g; s#'\\./#'../#g\" tests/bank/accounts/*.ts"
```

(Adjust the quoting as needed. The effective expression is
`s#'\.\./#'../../#g; s#'\./#'../#g`.)

- **The order is mandatory.** `'../` → `'../../` runs first, then `'./` → `'../`. The reverse
  order would double-prefix the `./` specifiers.
- The sed is not anchored to `import`, so it also covers multiline `} from '…'` lines, `import type`
  lines, and both paths on every `jest.mock(…, () => jest.requireActual(…))` line.
- Expected results:
  - `'../../src/bank/ledger.query.js'` → `'../../../src/bank/ledger.query.js'`, and the same for
    `src/core/…`.
  - `'./support/bank-e2e.js'` → `'../support/bank-e2e.js'`.
  - `'./account.test-support.js'` → `'../account.test-support.js'`.
  - `'./bank-controllers.test-support.js'` → `'../bank-controllers.test-support.js'`.
  - `jest.mock('../../../src/bank/ledger.query.js', () => jest.requireActual('../support/in-memory-ledger.query.js'));`
- Keep every `.js` extension. Make no `describe`, `it`, `expect`, fixture or comment changes.
- Keep `account-balances.query.js` mocked with `in-memory-ledger.query.js`. That is intentional.

Commit this as a separate commit after the rename commit. Put the exact command in the PR
description for reuse by #280–#288.

## Files to Change
- `backend/tests/bank/accounts/*.ts` (the 20 moved specs): relative specifiers in `import`,
  `} from`, `jest.mock` and `jest.requireActual` gain one `../`.
