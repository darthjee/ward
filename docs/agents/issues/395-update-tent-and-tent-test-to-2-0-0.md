# Update tent and tent-test to 2.0.0

## Context

The project currently uses the `darthjee/tent` and `darthjee/tent-test` images at version 1.1.0.
Version 2.0.0 is available and changes some runtime behaviour, described in the upgrade note in
the `darthjee/tent` repository, `docs/guides/tent/reference/php-error-output.md`: stray output is
discarded, `exit`/`die` now answer 500, `Server` headers change and the error log drops `Referer`.

## What needs to be done

- **Upgrade note:** read it and adapt the Ward proxy configuration and custom code if affected.
- **Infra:** bump both images to 2.0.0 in `docker-compose.yml` and `.circleci/config.yml`.
- **Repository:** add `proxy/dev_configuration/.configured` (written on the first request) to
  `.gitignore`.
- **Docs:** recheck the Tent behaviour noted in `docs/agents/architecture/security.md`
  (`Origin` and `Host`).
- **Proxy:** run the proxy tests and lint.
- **After deploy:** confirm production serves the app and not the new setup wizard.

## Acceptance criteria

- [ ] The upgrade note has been read and any affected proxy code or configuration adapted
- [ ] `docker-compose.yml` and `.circleci/config.yml` use `tent` and `tent-test` 2.0.0
- [ ] `proxy/dev_configuration/.configured` is ignored by git
- [ ] The `Origin` and `Host` behaviour described in `docs/agents/architecture/security.md` has been
      rechecked against 2.0.0
- [ ] Proxy tests and lint pass
- [ ] After deploy, production serves the app and not the new setup wizard
