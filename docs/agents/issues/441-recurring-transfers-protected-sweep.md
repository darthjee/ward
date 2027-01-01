**Spec hub:** [docs/agents/specs/recurring-transfers/specs.md](docs/agents/specs/recurring-transfers/specs.md)

## Context

Part of Epic #228. Schedules and their API come from the schedule model and API issue of this split. This issue adds the protected sweep, which an external scheduler calls to turn due occurrences into linked transfer pairs.

This issue implements part of the spec for #438. The spec hub is the path in this issue's `**Spec hub:**` pointer. The hub is the technical source of truth: where it and this issue disagree on technical detail, the hub wins.

**Implements:** [execution.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs/recurring-transfers/execution.md), [recurrence.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs/recurring-transfers/recurrence.md), [lifecycle.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs/recurring-transfers/lifecycle.md), [security-operations.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs/recurring-transfers/security-operations.md), [testing.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs/recurring-transfers/testing.md)

## What to do

- Add `POST /bank/transfer-schedules/sweep.json`, guarded by `WARD_TRANSFER_SWEEP_SECRET`, with the batching and response of `execution.md`.
- Generate each due occurrence in one database transaction, with the locking order and crash safety of `execution.md`.
- Split `TransferWriter` so the sweep writes pairs with the same code as a manual transfer.
- Record `suppressed` outcomes using the account eligibility rules from the schedule model and API issue.
- Implement retries of `failed` occurrences.
- Add the post-handler form of `InvalidatesPaths` to the cache invalidation interceptor, keep existing declarations unchanged, and record it in `docs/agents/architecture/caching.md`.
- Add the secret's config and boot checks, and add it, empty, to `.env.dev.sample`.
- Not in this issue: provisioning the external scheduler (a maintainer task) and any frontend.

- Carry the `**Implements:**` links above to the hub sections this issue implements.

## Acceptance criteria

- The sweep behaves as in `execution.md`, and a per-schedule error does not fail the response.
- A missing, wrong or unset secret gives `404`; a short or reused secret fails boot.
- The sweep and security-operations tests of `testing.md` pass, including the generated-pair lifecycle cases.

## Dependencies

- Blocked by the schedule model and API issue of this split.

## Autonomous decisions

- **Scope boundaries:** as listed in "What to do"; no frontend, scheduler provisioning, proxy rule, Navi entry, migration, queue, timer or new dependency. Of the documentation, only `docs/agents/architecture/caching.md` changes here; `deployment.md` and `environment-variables.md` are left to the spec fold (hub fold map).
- **Dependency:** the blocking schedule model and API work is already merged (#440, PR #443), so this issue builds on its entities, recurrence helpers (`dueOccurrence`), account eligibility rules (`blockedReason`) and schedule locks.
- **Alternative solutions:** none reopened; the external scheduler, the schedule row lock as the claim and the shared transfer writer are fixed by the spec.
- **Sweep structure:** follow the reminder sweep's pattern (resident controller, constant-time secret guard, lazy loader, injectable clock for "today" and the 60-second limit), with the logic in the lazy `BankModule` as `security-operations.md` states.
- **Edge cases (duplicate key):** a unique-key duplicate rolls back the pair, is not counted as `generated` or `failed`, and the schedule is then marked swept so it does not keep `has_more` true (assumption: smallest reading of "counts as already done").
- **Edge cases (counts):** `generated`, `suppressed` and `failed` count the outcomes recorded in this call; `processed` counts schedules marked swept, so one left unmarked (deadlock, lock timeout, failure not recorded) is not in it (assumption: simplest reading consistent with `execution.md`).
- **Edge cases (schedule gone):** if the schedule no longer exists when a failed attempt is being recorded, nothing is recorded (assumption: there is no row left to attach it to).
- **Backward compatibility:** manual transfers keep their behaviour and errors, existing `InvalidatesPaths` declarations are unchanged, and an unset secret leaves the sweep off.
- **Testing strategy:** the Sweep, Security and operations and generated-pair lifecycle cases of `testing.md`, with MySQL integration tests, run through `docker-compose`; the cache-policy coverage spec accepts the post-handler declaration.
- **Performance and security considerations:** as in `security-operations.md` (100-schedule batch, sequential handling, 60-second limit, uniform `404`, boot checks, counts and codes only in responses and logs); the new endpoint gets a security review before merge.
- **Owning module:** the existing lazy `bank` module; no new module and no access to another module's data.
- **Data sensitivity and ownership:** financial data; the owner comes from the source account in the database, and the sweep acts for no user and passes no role.
- **Memory footprint:** fits the 512 MB host; only a thin controller, the guard and its config are resident additions.
- **Caching:** the sweep is `never`, Navi warms nothing, and it invalidates only the bank prefixes of the owners written in the call.
