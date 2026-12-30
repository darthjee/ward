# Configure Pidgey as an email method

## Context

The mail module only has the `native` (SMTP) method. Citadel already ships a second one,
`pidgey`, which delivers mail through the Pidgey HTTP service; Ward should offer it too.

## What needs to be done

Backend:

- Port `backend/src/pidgey/` from citadel, with its specs (`backend/tests/pidgey/`), renaming
  the `CITADEL_PLACEHOLDER_*` variables to `WARD_*`.
- Add `pidgey-client` pinned to `0.4.0`, plus the Jest settings it needs as an ESM-only package.
- Bring the Ward mail module up to what Pidgey relies on: `MailService.registerMethod`, the
  bootstrap check that the configured method is registered, the `MAIL_CONFIG` export, `pidgey`
  in the known method names, and SMTP variables required only for `native`. `native` stays the
  default, so existing setups keep working unchanged.

Docs and configuration:

- Add the `WARD_PIDGEY_*` variables to `.env.dev.sample` and
  `docs/agents/environment-variables.md`.
- Add `docs/agents/modules/pidgey.md` and update the mail module docs.

Production (manual, done by the repository owner, not by the pull request):

- Set `WARD_EMAIL_METHOD=pidgey` and the `WARD_PIDGEY_*` variables in production and confirm
  that a password recovery email arrives.

## Acceptance criteria

- [ ] Port `backend/src/pidgey/` from citadel, with its tests
- [ ] Add `pidgey-client` 0.4.0
- [ ] Add the `WARD_PIDGEY_*` variables to `.env.dev.sample` and `docs/agents/environment-variables.md`
- [ ] Set up production and confirm that a password recovery email arrives (manual)
