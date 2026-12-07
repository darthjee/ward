# Record baselines

Before touching anything, record for each of the 8 source files the line count
(`wc -l`) and the number of tests jest reports:

```
docker-compose run --rm ward_tests yarn test src/bank/tests/<file> --verbose
```

Also record the overall coverage summary from
`docker-compose run --rm ward_tests yarn coverage`. Each later step compares its result
against these numbers, and its commit message quotes them, e.g.
`Baseline 362 lines / N tests; now 150 + 90 + 185 lines, N tests unchanged`.

Current line counts:

| File | Lines |
|---|---|
| `transactions.e2e-spec.ts` | 362 |
| `transaction-locks.e2e-spec.ts` | 330 |
| `transfers.e2e-spec.ts` | 313 |
| `transfer-locks.e2e-spec.ts` | 318 |
| `transfer-links.e2e-spec.ts` | 363 |
| `transaction.service.write.spec.ts` | 488 |
| `transfer-pair.writer.spec.ts` | 484 |
| `transfer-link.writer.spec.ts` | 435 |

## Files to Change
- None. This step only measures.
