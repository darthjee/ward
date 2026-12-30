# Backend Plan: Configure Pidgey as an email method

Main plan: [plan.md](plan.md)

## Context
Source of the port: `../citadel/backend/` (sibling checkout). Its variables are prefixed
`CITADEL_PLACEHOLDER_`; Ward uses `WARD_`.

## Implementation Steps

### Step 1 — Mail module: registration seam
Port from citadel's `src/mail/`, keeping Ward's behaviour otherwise (do not port unrelated
changes such as address masking):

- `mail.tokens.ts`: `MAIL_METHOD_NAMES = ['native', 'pidgey']`.
- `mail.config.ts`: for a known method other than `native`, an enabled config with `from: ''`
  and `transport: null` (SMTP variables not read); export `readTrimmed` and `throwIfInvalid`.
- `mail.method.ts`: `NativeEmailMethod` accepts a `null` transporter and `deliver` throws
  `mail: native method is not configured`.
- `mail.module.ts`: nullable transporter handling (log "enabled" with the method when there is
  no transport), export `MAIL_CONFIG` along with `MailService`.
- `mail.service.ts`: `registerMethod(name, method)` (throws on duplicate) and the
  `onApplicationBootstrap` check that the configured method is registered.

### Step 2 — Pidgey module
- Add `pidgey-client` pinned to exactly `0.4.0` (through `docker-compose run`), updating
  `yarn.lock`.
- Port `src/pidgey/` (`pidgey.module.ts`, `pidgey.config.ts`, `pidgey.tokens.ts`,
  `pidgey-email.method.ts`) with the `WARD_PIDGEY_{BASE_URL,TOKEN,TIMEOUT_MS,MAX_RETRIES,INTEGRATION}`
  variables, and import `PidgeyModule` in `app.module.ts`.
- Port `tests/pidgey/` and the matching new mail specs; add the Jest ESM transform settings
  from citadel's `jest.config.mjs`.
- `pidgey-client` is ESM-only and needs Node.js 22.12 or later: check the Node version of the
  dev, CI and production images.

## Files to Change
- `backend/src/mail/{mail.tokens,mail.config,mail.method,mail.module,mail.service}.ts`
- `backend/src/pidgey/*` — new
- `backend/src/app.module.ts`
- `backend/tests/pidgey/*` — new; `backend/tests/mail/*` — extended
- `backend/package.json`, `backend/yarn.lock`, `backend/jest.config.mjs`

## CI Checks
- `backend`: `yarn lint`, `yarn typecheck`, `yarn coverage`, `yarn build` (through `docker-compose run`)

## Notes
- `native` stays the default; existing environments must keep booting unchanged.
- Architect: `.env.dev.sample`, `docs/agents/environment-variables.md`,
  `docs/agents/modules/pidgey.md` (new), `docs/agents/modules/mail.md` and the doc indexes that
  list modules.
- Setting up production and confirming a password recovery email is a manual step for the
  repository owner and is not part of the pull request.
