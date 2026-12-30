# proxy Plan: Update tent and tent-test to 2.0.0

Main plan: [plan.md](plan.md)

## Shared contracts
Images are `darthjee/tent:2.0.0` and `darthjee/tent-test:2.0.0`.

## Implementation Steps

### Step 1 — Fix the test double
Add `skipCache(): void` and `cacheSkipped(): bool` (returns false) to `DomainHashTestRequest`.

### Step 2 — Adapt the backend rules
In both environments, remove the `CacheStalenessMiddleware` block, update the header comment
accordingly, and set `'timeout' => 90` on the `default_proxy` handler.

## Files to Change
- `proxy/extension/tests/support/DomainHashTestRequest.php` — new interface methods
- `proxy/dev_configuration/rules/backend.php` — middleware removal, timeout, comments
- `proxy/prod_configuration/rules/backend.php` — same

## CI Checks
- `proxy/extension`: PHPUnit on the `darthjee/tent-test:2.0.0` image (CI job: `proxy_extension_tests`)
