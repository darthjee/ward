# Architecture — Proxy

Tent (`darthjee/tent`) is the single entry point on port 3000 in both dev and prod. It's a
small PHP reverse proxy/static file server, entirely backend-language-agnostic — it just
proxies to `http://backend:8080` and `http://frontend:8080` by container link alias (dev) or a
host-specific `$backendHost`/`$staticRoot` pair (prod). See
[How to Use Tent](../external/how-to-use-tent.md) for the full rule/middleware/cache reference —
this page only covers how Ward configures it.

## Rule loading order

`configure.php` requires rule files in order — order matters, later rules act as catch-alls:

1. `rules/frontend.php` — dev: proxies to Vite (HMR); prod: serves static `dist/` output
2. `rules/backend.php` — routes every `*.json`-suffixed URL to the NestJS backend, with cache
   middlewares (`CacheInvalidationMiddleware`, `ExpiredTokenCacheBypassMiddleware`, `SetClientIpMiddleware`)
3. `rules/redirects.php` — catch-all: `GET /path → /#/path` (302) — **must stay last**

There is no `rules/admin.php` — Ward has no admin UI (see `docs/agents/product.md`).

## Dev vs. prod configuration

`proxy/dev_configuration/` and `proxy/prod_configuration/` mirror the same rule shape, but
differ in where hosts/paths come from:

- **Dev** (`locals.php`): `$cacheFolder` only — hosts are hardcoded container link aliases
  (`http://backend:8080`, `http://frontend:8080`).
- **Prod** (`locals.php.sample`, real `locals.php` gitignored on the actual host):
  `$backendHost`, `$staticRoot`, `$cacheFolder` — since production isn't a docker-compose
  network, the backend (Render) and static assets (SSH host) live at real URLs/paths, not
  container aliases.

## Custom extension code

`proxy/extension/lib/` holds custom PHP classes extending Tent's own `Tent\Middlewares`/
`Tent\Cache` namespaces, wired up via `proxy/extension/loader.php`:

- `CacheControlMiddleware` — sets an explicit `Cache-Control: max-age=<N>` header (used by the
  static-serving prod frontend rule).
- `SetClientIpMiddleware` — overwrites `X-Forwarded-For` with Tent's own view of the client IP,
  so the backend can trust it.
- `CacheInvalidationMiddleware` — reads the backend's `X-Cache-Invalidate` response header and,
  on a 2xx non-GET/HEAD response, recursively clears the listed path subtrees in the cache
  folder. It always strips the header. See [API Caching](./caching.md#invalidation).
- `CacheSubtreeClearer` (`lib/cache/`) — the helper behind it. It validates each path, confines
  it to the cache folder (`realpath`), refuses symlinks, and deletes the subtree.
- `AccessTokenCookie` (`lib/cache/`) — reads the `access_token` cookie and decodes its JWT `exp`
  (no signature check). Shared by the two classes below.
- `AccessTokenRequestHasher` (`lib/cache/`) — the per-caller cache key. See
  [Request hasher](#request-hasher).
- `ExpiredTokenCacheBypassMiddleware` — marks expired-token requests `X-Skip-Cache`. See
  [Expired-token bypass](#expired-token-bypass).
- `TestHeaderMiddleware` — sample middleware demonstrating the extension pattern.
- `DomainHash` — derives a per-domain cache folder name (used internally by Tent's own caching).

This is deliberately a **small, backend-agnostic** set. Don't add classes coupled to
application-specific concepts (e.g. file uploads, per-entity cache cleanup) without a product
decision backing it — see `proxy.md` in `.claude/agents/` for the full rule.

## Coding style

Proxy PHP follows **PSR-12**. The root `phpcs.xml` enforces it for `proxy/extension/lib`,
`proxy/extension/tests`, `proxy/dev_configuration` and `proxy/prod_configuration`. Codacy reads
the same ruleset, and you can check locally with `docker-compose run --rm proxy_lint`.

## Cache opt-in, per-caller key and bypass

The backend rule is an **opt-in** cache. A 2xx `*.json` response is stored only when it carries
the header named by `'require_cache_header' => 'X-Cache-Allow'`; a response carrying
`'skip_cache_header' => 'X-Skip-Cache'` bypasses the cache entirely, and that header always
wins. The backend decides this per route through its cache classes (`public`, `user-scoped`,
`never`), declared with `@CachePolicy()`: `public` and `user-scoped` GET/HEAD responses send
`X-Cache-Allow`; `never` and any non-GET/HEAD response send `X-Skip-Cache`.

### Request hasher

`'request_hasher' => ['class' => 'Tent\\Cache\\AccessTokenRequestHasher']` replaces Tent's
query-only key. `AccessTokenRequestHasher` (`lib/cache/`) reads the `access_token` cookie and
returns `sha256(token + '|' + query)`, or the plain query hash when there is no token. The raw
token never appears in a key or path.

`filter_query_params` stays unset: it must never drop a parameter that defines scope.

### Expired-token bypass

`ExpiredTokenCacheBypassMiddleware` (`lib/middlewares/`) decodes the access token's JWT payload
(no signature check, no secret) and, when `exp` has passed or is unreadable, sets
`X-Skip-Cache` on the request so it is neither served from the cache nor stored. It is
registered under the rule's `prependMiddlewares` because it must run **before** the handler's
`FileCacheMiddleware`; anything in the rule's `middlewares` runs after the cache.

### Excluded headers

The handler lists `Authorization` in
`additional_excluded_headers`, so credentials are never stored (`Set-Cookie` is excluded by
Tent's defaults).

The same rule also carries the invalidation middleware. It has no staleness middleware, so there
is no background refresh (see [Freshness](./caching.md#freshness)):

- `CacheInvalidationMiddleware` (`location => $cacheFolder`) clears the subtrees listed in the
  backend's `X-Cache-Invalidate` header after a successful write. It is registered under
  `prependMiddlewares`, so its response step runs before the handler's `FileCacheMiddleware` could
  store the header. The handler also lists the header in `additional_excluded_headers` as a
  second layer, and sets `'cache' => $cacheFolder` explicitly so both use the same folder. It
  replaces Tent's `CacheCleanupMiddleware`, which only cleared the written path itself.

### Upstream timeout

The backend rule's handler sets `'timeout' => 90` (Tent's default is 30s total, 5s connect), so
that a backend cold start does not turn into a 504.

The full strategy — classes, header table, freshness, invalidation, and Navi — lives in
[API Caching](./caching.md). Don't restate it here.

See `.claude/agents/proxy.md` for the full rule-structure reference and local dev commands.
