# Plan: Update tent and tent-test to 2.0.0

Issue: [395-update-tent-and-tent-test-to-2-0-0.md](../../issues/395-update-tent-and-tent-test-to-2-0-0.md)

## Overview
Bump both Tent images to 2.0.0 and adapt the proxy so that behaviour stays as it is on 1.1.0.
On 2.0.0 the request interface has two new methods (breaking the test double), the background
cache refresh starts running (it was inert before, so the middleware is removed), and upstream
timeouts now default to 5s connect and 30s total (raised to survive backend cold starts).
The upgrade note itself (stray output, exit/die, Server, Referer) affects no Ward code, and the
existing production `configure.php` keeps the setup wizard from showing.

## Agents involved

- [proxy](proxy.md)
- [infra](infra.md)
- [backend](backend.md)

The architect updates `docs/agents/` (version strings, `caching.md`, `proxy.md`, `security.md`).

## Shared contracts

- Image versions: `darthjee/tent:2.0.0` and `darthjee/tent-test:2.0.0`.
- `CacheStalenessMiddleware` is removed from both `rules/backend.php`. There is no background
  refresh and no age limit enforced on a cache hit, exactly as observed on 1.1.0.
