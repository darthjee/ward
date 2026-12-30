# Folder Structure

## Project Root

| Path | Purpose |
|---|---|
| `backend/` | Node.js/NestJS app, TypeScript + TypeORM/MySQL. The Auth, Mail and Bank modules exist; each domain module (`bank`, `protocol`, `car-performance`, `links`, …) gets its own folder under `src/` — see `docs/agents/product.md` |
| `frontend/` | React 19 + Vite app — the login modal, device-authorization flow, hash routing, and `client/` HTTP layer already exist; each domain module adds its own `client/<module>/<Name>Client.js` and pages under `components/resources/<area>/pages/` |
| `proxy/` | PHP Tent proxy config (`dev_configuration/`, `prod_configuration/`, `extension/`), plus `extension.exclude` (patterns left out when `upload_extension` deploys `extension/`) |
| `dockerfiles/` | `base/` (one shared Dockerfile for all four `*-base` images) plus one directory per leaf image |
| `docker_volumes/` | Bind-mount targets for local dev (gitignored contents) |
| `docs/agents/` | Agent-facing documentation, hub + per-topic pages (this directory) |
| `bin/` | Language-agnostic CI shell scripts (`image.sh`). `deploy_frontend.sh` is not in the repo — it ships in the `vite_ward-base` and `darthjee/tent` images (see `docs/agents/deployment/pipeline.md`) |
| `scripts/` | Release shell scripts (`release.sh` with its parts in `release/`, `bump_version.sh`, `deploy.sh`, `render.sh`, `wake_navi.sh`, `warm_navi_cache.sh`) and their tests in `tests/` (`docker-compose run --rm scripts_tests`) |
| `.circleci/` | CI pipeline config (validate with `docker-compose run --rm circleci config validate`) |
| `.claude/agents/` | Specialist AI agent definitions |
| `.github/` | Commit/PR templates + `copilot-instructions.md` |
| `navi/` | Navi cache-warmer config |
| `Makefile` | Dev command interface |
| `docker-compose.yml` | Full stack service definitions (includes a `circleci` service running the CircleCI CLI to validate `.circleci/config.yml`) |
| `docker-compose.ports.yml` | Opt-in host port mappings (127.0.0.1), loaded together with `docker-compose.yml` by `make dev-up`; the base file publishes no ports |
| `version` | Base-image version registry |
| `.env.dev.sample`, `.env`, `.env.prod` | Environment variable files |
| `.codacy.yml`, `.gitguardian.yaml`, `.trivyignore` | Static analysis / secret-scanning / vulnerability-scan config |

## `backend/` — Backend

| Subdirectory / File | Description |
|---|---|
| `src/main.ts` | Nest app bootstrap (cookie-parser, global `ValidationPipe`, `PORT`) |
| `src/app.module.ts` | Root module — see `docs/agents/architecture/backend.md` |
| `src/core/` | Core layer: JWT Guard, `@Public()` decorator, CacheToken service, `LazyModuleLoader` wrapper, the owner context (`OwnerContextGuard`, `@OwnerScopedController()`, `@CurrentOwner()`, `ownerWhere()` — see `docs/agents/modules/auth/organizations/owner-context.md`), `@StrictBody()`. Organised in sub-folders by responsibility: `auth/`, `owner/`, `cache/`, `logging/`, `http/`, `validation/`, `config/` (only `lazy-module-loader.service.ts` stays at the root) — see `docs/agents/architecture/backend.md` |
| `src/database/` | TypeORM `DataSource` config + `migrations/` (`<timestamp>-<module>-<action>.ts`) |
| `src/health/` | `GET /health.json` controller |
| `src/auth/` | Auth module, organizations included — see `docs/agents/modules/auth.md` |
| `src/bank/` | Bank module (lazy): resident controllers and config, lazy `BankModule` services — see `docs/agents/modules/bank.md` |
| `src/pidgey/` | Pidgey module — always-on `pidgey` email method registered into the Mail module — see `docs/agents/modules/pidgey.md` |
| `src/mail/` | Mail module — always-on, no routes/entities; filesystem email templates live under `mail/templates/` — see `docs/agents/modules/mail.md` |
| `tests/` | Jest specs, one folder per module (`tests/<module>/`), mirroring `src/`, and test support code in `tests/support/<module>/`; not compiled into `dist/` nor shipped in the production image |
| `dist/` | Compiled build output (gitignored) |
| `nest-cli.json`, `tsconfig.json`, `tsconfig.build.json`, `jest.config.mjs`, `jest.integration.config.mjs`, `package.json`, `eslint.config.mjs` | Tooling config |

## `frontend/` — Frontend

| Subdirectory / File | Description |
|---|---|
| `assets/js/` | React source code — `App.jsx`/`main.jsx` entry, `components/` (login modal, header, resource pages), `client/` (HTTP layer), `utils/routing/` (hash router), `utils/polling/` (device-authorization poller), `utils/validation/` (shared form validators) |
| `specs/` | Jasmine test files, mirrors `assets/js/`; `specs/support/jsx-loader.mjs` runs JSX under Node |
| `index.html` | Vite HTML entry point |
| `vite.config.js`, `eslint.config.mjs`, `package.json` | Tooling config |

## `proxy/` — Tent Proxy

| Subdirectory / File | Description |
|---|---|
| `dev_configuration/` | Dev routing rules: `configure.php`, `locals.php`, `rules/{frontend,backend,redirects}.php` |
| `prod_configuration/` | Prod routing rules — same shape, host-specific vars via `locals.php.sample` |
| `extension/lib/` | Custom PHP middleware (`CacheControlMiddleware`, `SetClientIpMiddleware`, `TestHeaderMiddleware`) + `cache/DomainHash.php` — trimmed to backend-agnostic classes only, no upload/admin-staff code |
| `extension/tests/` | PHPUnit tests, mirrors `extension/lib/` |

## `docker_volumes/` — Mounted Volumes

| Subdirectory | Description |
|---|---|
| `mysql_data/` | MySQL data persistence |
| `node_modules/` | Frontend deps cache |
| `static/` | Frontend build output, served by the proxy |
| `proxy_cache/` | Tent's HTTP response cache |

## `.claude/agents/` — Claude Code Configuration

| File | Description |
|---|---|
| `architect.md` | Cross-cutting coordinator |
| `backend.md` | NestJS/TypeORM/Jest/ESLint |
| `infra.md` | docker-compose, Dockerfiles, CI, deploy scripts, Makefile |
| `frontend.md` | React/Vite/Jasmine/ESLint |
| `proxy.md` | Tent PHP proxy config + extension |
| `cache.md` | Navi cache-warmer config |
| `security.md` | Read-only security reviewer |
| `data-access.md` | Read-only access-control reviewer |
| `product-owner.md` | Read-only product-definitions reference |

## `docs/agents/` — Documentation

| Subdirectory / File | Description |
|---|---|
| `architecture/` | Per-area architecture pages (`proxy.md`, `frontend.md` with `frontend/auth-flow.md`, `frontend/user-approval.md`, `frontend/owner-context.md`, `frontend/api-errors.md`, `backend.md`, `modular-pattern.md`, `infra.md`, `caching.md`, `security.md`) |
| `modules/` | One page per backend module (tier, entities, events, config, rules), plus `<module>/<topic>.md` sub-pages — `auth.md` (+ `auth/routes.md`, `auth/entities.md`, `auth/jwt-refresh.md`, `auth/device-authorization.md`, `auth/admin-and-events.md`, `auth/user-approval.md`, `auth/organizations.md` with `organizations/owner-context.md`, `organizations/security.md`), `mail.md` and `bank.md` (+ `bank/accounts.md`, `categories.md`, `transactions.md`, `transfers.md` with `transfers/model.md`, `transfers/operations.md`, `transfers/cross-cutting.md`, `debt.md`, `investment.md`, `provider-expense.md`, `bills.md` with `bills/provider-bills.md`, `bills/payments.md`, `bills/calendar.md`, `reconciliation.md` with `reconciliation/model.md`, `reconciliation/lifecycle-and-locks.md`, `reconciliation/operations.md`, `reconciliation/decisions.md`, `ui.md` with `ui/linked-transfers.md`, `ui/reconciliation.md`, `ui/providers-and-bills.md`, `ui/calendar.md`) today; each domain module adds its own |
| `specs/` | Temporary per-feature spec folders (`specs/<feature>/`), listed in and governed by `specs.md`; each is deleted once its feature is folded into the permanent docs |
| `plans/` | Implementation plans, one directory per issue |
| `issues/` | Detailed specs for open issues, one file per issue |
| `index.md`, `summary.md`, `folder-structure.md`, `flow.md`, `architecture.md`, `contributing.md`, `cache-warmer.md`, `product.md`, `issue-enhancement.md`, `specs.md` | Top-level reference docs |

## `dockerfiles/` — Service Images

The four `*-base` images (`ward-base`, `vite_ward-base`, `production_ward-base`,
`circleci_ward-base`) are all built from the single parameterised `dockerfiles/base/Dockerfile`:
one named target per image (`docker build --target <image>`), with the per-image build args
(base image, user, directories, rsync pin, ...) defined in the `build_args` function of
`bin/image.sh`. The leaf images (`ward`, `production_ward`, `vite_ward`) keep their own
directory under `dockerfiles/`, each `FROM` its published base image. See `ls dockerfiles/` for
the current list. The backend image family (`ward-base`,
`circleci_ward-base`, `production_ward-base`) is built but not published to Docker Hub —
see `docs/agents/architecture/infra.md` for the CircleCI `release-image` jobs that publish each
image family (and which ones actually push to Docker Hub).
