# infra Plan: Update tent and tent-test to 2.0.0

Main plan: [plan.md](plan.md)

## Shared contracts
Images are `darthjee/tent:2.0.0` and `darthjee/tent-test:2.0.0`.

## Implementation Steps

### Step 1 — Bump the images and ignore the marker
Bump every `tent` and `tent-test` tag, and ignore `proxy/dev_configuration/.configured`.

## Files to Change
- `docker-compose.yml` — image tags
- `.circleci/config.yml` — image tags
- `.gitignore` — add `proxy/dev_configuration/.configured`
