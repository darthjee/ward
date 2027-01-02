# Architecture — API Caching Strategy

This page is the single source of truth for how Ward's API responses are cached. Other docs
(proxy, cache warmer, flow, auth routes) link here rather than restating the rules.

## Default: opt-in caching with a per-caller key

Tent's backend rule (`proxy/*_configuration/rules/backend.php`) routes every `*.json` URL to
the NestJS backend through `default_proxy`. Caching is **opt-in**: the rule sets
`'require_cache_header' => 'X-Cache-Allow'`, so a 2xx response is stored only when the backend
sends `X-Cache-Allow`. `'skip_cache_header' => 'X-Skip-Cache'` is still set and always wins: a
response carrying it bypasses the cache entirely.

The cache key is **per caller**. Ward's `AccessTokenRequestHasher`
(`proxy/extension/lib/cache/`) reads the `access_token` cookie and returns
`sha256(access_token + '|' + query)`. With no token it returns the plain query hash, so anonymous
`public` responses stay shared. The raw token is only ever hashed; it never appears in a key or
path. The key still ignores the HTTP method, which is why the backend treats every non-GET/HEAD
request as `never` (see [Response headers](#response-headers)).

Credentials are never stored: `additional_excluded_headers => ['Authorization']` is set on
the handler; `Set-Cookie` and Tent's other defaults are already
excluded.

## Cache classes

Every API route belongs to exactly one cache class, declared on the backend with
`@CachePolicy(CacheClass.X)` (`backend/src/core/cache/cache-policy.decorator.ts`). The enum lives in
`backend/src/core/cache/cache-class.ts`. The decorator can be applied at controller level or at route
level; a route-level class overrides the controller's.

| Class | Enum | Use it for | Examples |
|---|---|---|---|
| `public` | `CacheClass.Public` | Data identical for every caller, readable by anyone | Reference data readable by anyone (none exist yet) |
| `user-scoped` | `CacheClass.UserScoped` | Data that depends on who the caller is | A user's own saved resources, once any exist |
| `never` | `CacheClass.Never` | Auth, tokens, admin, and operational endpoints | Every `AuthController`, `AdminController` and `AuthorizationRequestController` route; `GET /health.json`, `GET /ready.json` |

How to pick one:

- If the response differs by caller in any way (session, user id, role), it is **not** `public`.
- Auth, token, and admin endpoints are always `never`.
- Operational endpoints (`health.json`, `ready.json`) are always `never`: they must always reach
  the backend, or a cached health/readiness check could report ok while the backend (or its
  database) is down.
- `user-scoped` is cached in the proxy, per caller (see [Per-user cache](#per-user-cache)).
  Logged-in callers' `public` responses are keyed per caller too.
- When in doubt, choose `never`.

**Enforcement:** a backend spec walks every registered controller route and fails when a route
declares no class (`backend/tests/core/cache/cache-policy.coverage.spec.ts`).
A route with no class is never cached (no `X-Cache-Allow`), but the spec still fails. The
`cache` agent also reviews, read-only, that every endpoint declares a class, that
`public`/`user-scoped` GETs send `X-Cache-Allow`, and that `never` endpoints and writes send
`X-Skip-Cache`. Neither header is ever set by hand.

## Response headers

The global `CachePolicyInterceptor` sets the headers **before** the handler runs, so errors
thrown by the handler carry them too. Rejections from guards (the global `OriginGuard`, `JwtGuard` and
`AdminGuard`, and `OwnerContextGuard`'s uniform 404 and `@MinOrgRole` 403) happen before
interceptors and carry no cache headers; that is harmless because
Tent only caches 2xx responses.

| Effective class | `X-Cache-Allow` | `X-Skip-Cache` | `Cache-Control` |
|---|---|---|---|
| `public`, GET/HEAD | `true` | *(absent)* | `public, max-age=10` |
| `user-scoped`, GET/HEAD | `true` | *(absent)* | `private, no-store` |
| `never` | *(absent)* | `true` | `no-store` |
| any class, method other than GET/HEAD | *(absent)* | `true` | `no-store` |
| no class declared | *(absent)* | *(absent)* | *(absent)*: not cached, but the coverage spec fails |

Because Tent's cache key ignores the method, **any method other than GET/HEAD is always treated
as `never`**, whatever class the route declares. This is enforced in the backend interceptor
rather than with a method matcher in the proxy rule.

`Cache-Control` is browser-facing guidance; Tent itself decides on `X-Cache-Allow` and
`X-Skip-Cache`. `user-scoped` keeps `private, no-store`, so caching happens in the proxy only,
never in the browser. The last row must never ship: the coverage spec fails first.

## Freshness

The proxy enforces **no age limit** and runs **no background refresh**: entries are served until a
write clears them, the token rotates, or the cache folder is reset.

Ward does not register Tent's `CacheStalenessMiddleware`. Up to Tent 1.1.0 it was declared but
never ran; on 2.0.0 it acts on every cache hit, and its refresher ignores
`require_cache_header` and `skip_cache_header` (it stores any 2xx) and skips the request
middlewares (including `SetClientIpMiddleware`). Do not add it back without addressing both and
re-running a security review.

The backend's `PUBLIC_MAX_AGE_SECONDS` (`backend/src/core/cache/cache-class.ts`) only sets the
browser-facing `public` `Cache-Control: max-age`; the proxy has no matching setting.

Nothing bounds by age how long a per-caller entry stays in the cache. A cache hit never
reaches `JwtGuard`, so logout, session revocation, admin demotion and leaving an organization
are not enforced on hits. The bound is the access token's `exp` claim: see
[Expired tokens](#expired-tokens).

## Invalidation

Invalidation is **declared by the backend and carried out by the proxy**, through the
`X-Cache-Invalidate` response header.

**Bank constraint.** Bank writes invalidate the **whole owner prefix**, so a transfer write
(create, mirrored `PATCH`, delete-both, link, unlink) clears both ledgers, both account details
and the account lists in one go. If bank ever moves to per-account invalidation, **every
transfer write must list both accounts' paths**; see
[Bank — Transfers → Caching](../modules/bank/transfers/cross-cutting.md#caching).

**Backend: declaration.** Every write route (any method other than GET/HEAD) declares which
cached GET paths it changes. The decorators live in `backend/src/core/cache/cache-invalidation.decorator.ts`:

| Decorator | Emits | Used by |
|---|---|---|
| `InvalidatesOwner()` | The owner's prefix: `/bank` for a personal write, `/orgs/<organizationId>/bank` for an organization write (id taken from `request.ownerContext`) | Applied by default through `OwnerScopedController` |
| `InvalidatesPaths(build)` | The paths returned by `build(request)` | Organization writes: `POST /orgs.json` gives `/orgs.json`; `PATCH /orgs/:orgId.json` gives `/orgs.json, /orgs/<orgId>.json` (`backend/src/auth/organizations/organization-invalidation.ts`) |
| `InvalidatesPathsAfter(build)` | The paths returned by `build(request)`, resolved only **after** the handler succeeded (metadata kind `paths-after`) | The transfer-schedule and reminder sweeps |
| `NoCacheInvalidation()` | Nothing | Auth, authorization-request and admin controllers |

The global `CacheInvalidationInterceptor` (`backend/src/core/cache/cache-invalidation.interceptor.ts`)
sets the header in an rxjs `tap` **after** the handler returns, so a thrown exception (4xx/5xx)
never carries it. It drops any unsafe path (see below). A write never emits the other owner's
prefix, and the backend must **never** emit `/orgs` or `/`: the clear is recursive, so that
would wipe every organization's tree.

`InvalidatesPaths` calls its builder **before** the handler. A write that only learns while
running what it changed uses `InvalidatesPathsAfter` instead (see
[Scheduled transfers](#scheduled-transfers)).

**Enforcement:** `cache-policy.coverage.spec.ts` fails when a write route declares no
invalidation, when an owner-scoped route does not resolve to the owner default, or when a
`paths` or `paths-after` declaration emits `/` or `/orgs`.

**Header format.** A comma-separated list of absolute paths, e.g.
`X-Cache-Invalidate: /orgs.json, /orgs/3.json`. Each path starts with `/`, is not `/` itself,
and contains no query, fragment, scheme, backslash, NUL, percent-encoding, or empty/`.`/`..`
segment. Invalid entries are ignored; the others are still honoured.

**Proxy: clearing.** Ward's `CacheInvalidationMiddleware`
(`proxy/extension/lib/middlewares/`) runs on the backend rule. When the response is 2xx and the
method is not GET/HEAD, it recursively clears each listed path subtree in the cache folder:
every entry whose path equals the given path or lies under it as a path-segment prefix, for
every query variant, caller and method. `/bank` clears `{cache}/bank/**`, but not
`{cache}/bank.json/**`; `/orgs/3/bank` never touches `/orgs/4/...`. Targets are confined to the
cache folder and symlinks are never followed. The middleware **always** strips the header,
whatever the status or method, so it is neither stored in the cache nor sent to the client.

**Granularity and accepted costs.**

- Invalidation is per owner subtree, not per entity. One personal bank write clears every
  user's `/bank` entries. This is accepted: the clear is cheap, and the next reads repopulate it.
- Race windows are accepted. A GET that misses while a write is in flight can store a value from
  before the write. It is served until another write clears it, the token rotates, or the cache
  folder is reset.

**Out-of-band writers.** Anything that changes data without going through a backend write route
(manual SQL, scripts, migrations that rewrite data) does not emit the header. Such a writer must
either purge the cache folder itself or only touch data that is never cached. No purge endpoint
is built for now.

Tent's own `CacheCleanupMiddleware` was **removed** from the backend rule. It only cleared the
written path's own collection/entity, so it could not express cross-path effects.

Bank and organization GETs are `user-scoped` and cached per caller, so a write clears every
caller's entries under the owner subtree.

## Bill reminder sweep

`POST /bank/reminders/sweep.json` (cache class `never`) declares `InvalidatesPathsAfter`: `/bank`
when it created at least one in-app item, nothing otherwise. The scheduler calls it through the
proxy. Without it a cached inbox list would hide new items. **Accepted gap:** a request that fails,
or whose response is lost, after creating items clears nothing, and so does a sweep that does not
pass through the proxy (such as one run inside the backend). The reads stay stale until the next
bank write or until the access token rotates (`user-scoped` entries are keyed by it; 15 minutes by
default).

The preference and inbox `GET`s are `user-scoped` and their `PATCH`es `never`; marking an item
read invalidates the owner's `/bank` prefix, as other bank writes do. Navi warms none of them.

> Folded from spec `docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md` by #452.

## Scheduled transfers

- Schedule and occurrence `GET`s are `user-scoped`; their writes are `never` and invalidate the
  whole owner prefix, as every bank write. No route is `public`, and Navi warms nothing.
- The sweep writes ledgers and occurrences, so it declares `InvalidatesPathsAfter`. It never
  emits `/` or `/orgs`, and the list is bounded by its 100-schedule batch.
- `POST /bank/transfer-schedules/sweep.json` (cache class `never`) records the owners of the
  occurrence rows it wrote in `request.invalidatedOwners`, and emits `/bank` if any personal owner
  was written, plus `/orgs/<id>/bank` for each such organization; nothing when no row was written.
  **Accepted gap:** the sweep commits one schedule at a time, so a request that fails (or whose
  response is lost) after some commits sends no header. Those reads stay stale until the next
  write of that owner.
- The proxy only clears on a `2xx` response that passes through it, so the scheduler calls the
  sweep through the proxy and a per-schedule error never fails the response.
- `next_occurrence` depends on today's date, so a cached schedule response may show a past date
  until the next write or sweep clears the prefix. This is accepted.

> Folded from spec `docs/agents/specs/recurring-transfers/specs.md` by #428.

## Navi warm-up

Only `public` GET endpoints may be added to Navi's warm-up resources (`navi/resources/*.yml`).
`never` responses are never stored by Tent. `user-scoped` responses are cached per caller, but
are still never warmed: warming them with a real session would write that session's data to
disk.
Warm-up runs after tagged releases only. See [cache-warmer.md](../cache-warmer.md).

## Per-user cache

`user-scoped` GETs (and logged-in callers' `public` GETs) are cached in Tent under the caller's
`sha256(access_token + '|' + query)` key (see
[Default](#default-opt-in-caching-with-a-per-caller-key)). Only the holder of that exact token
can reach the entry. The key changes whenever the access token rotates (15 minutes by default),
and organization data is cached per member rather than shared; both lower the hit rate, and
that is accepted. No client-supplied identifying header is trusted, and the proxy never needs
the JWT secret.

### Expired tokens

Ward's `ExpiredTokenCacheBypassMiddleware` (`proxy/extension/lib/middlewares/`) runs in the
backend rule's `prependMiddlewares`, i.e. **before** the handler's `FileCacheMiddleware`
(anything in the rule's `middlewares` runs after the cache). It base64url-decodes the access
token's payload, without checking the signature (a forged token hashes to a different key
anyway), and reads `exp`. When the token has expired, or has no readable `exp`, it marks the
request `X-Skip-Cache`, so the request is neither served from the cache nor stored. Requests
with no token are left alone.

After logout or revocation, only someone who still holds the token can get hits, for at most
its remaining life (15 minutes or less by default). Logout also clears the cookie in the
browser. Raising `WARD_ACCESS_TOKEN_TTL_MS` widens this window directly. The backend never reads `X-Skip-Cache` from requests, and must not start to.

### On-disk retention

Every token rotation creates a new set of per-caller files. Entries keyed by an expired token are
unreachable, but they stay on disk until a write clears that path or the cache folder is reset on
deploy. Disk use grows with users × paths × rotations between deploys. This is accepted for now;
add time-based eviction (files older than the maximum token TTL) before adding `public` routes,
since the proxy does not check token signatures and forged tokens could otherwise create
unlimited entries on a `public` route.

The hasher and `ExpiredTokenCacheBypassMiddleware` each read the `access_token` cookie by
default; their cookie names must always match.

### Query parameters

`filter_query_params` stays unset on the backend rule. It must never drop a parameter that
defines scope, or two scopes would share one key.
