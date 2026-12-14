# Infra Plan: Clean up after moving backend tests: transitional config, production Dockerfile and docs

Main plan: [plan.md](plan.md)

## Shared contracts

- `nest build` uses `tsconfig.build.json` (`rootDir: ./src`, `include: ["src/**/*.ts"]`) and
  never reads `backend/tests/`, so deleting `tests/` in the builder is safe.
- The final image must contain no `tests/` folder and no spec file.

## Implementation Steps

### Step 1 — Remove `backend/tests/` from the production image

The builder stage of `dockerfiles/production_ward/Dockerfile` copies all of `./backend/`
into `/home/node/app/`, and the final stage copies that whole folder over. So
`backend/tests/` currently ends up in the image. The current line
`RUN find src -type d -name tests -exec rm -rf {} +` no longer matches anything.

- Replace that line with `RUN rm -rf /home/node/app/tests`.
  - Use the absolute path. The builder stage sets no `WORKDIR` of its own and inherits one
    from the base image, which the infra exploration could not confirm.
  - Adding `WORKDIR /home/node/app` to the builder and using `RUN rm -rf tests` is an
    acceptable alternative.
- Do **not** add a root `.dockerignore`. The build context is the repo root and is shared
  with the dev images, which need the tests.

Verify locally:

```bash
make build-production-base   # if darthjee/production_ward-base is not available
docker-compose build base_prod_build
docker run --rm --entrypoint sh darthjee/production_ward -c \
  'cd /home/node/app; test ! -e tests && echo "no tests dir"; \
   find . -path ./node_modules -prune -o \( -type d -name tests -o -name "*spec.ts" \) -print | grep . && echo FOUND || echo CLEAN; \
   ls dist/main.js'
```

The run should print `no tests dir` and `CLEAN`, and list `dist/main.js`.

## Files to Change

- `dockerfiles/production_ward/Dockerfile`: the dead `find src ... tests` line becomes
  `RUN rm -rf /home/node/app/tests`.

## Notes

- No CircleCI job builds this image. Render builds it on deploy, so the local verification
  above is the only check before release.
- Out of scope: line 2 pins `darthjee/scripts:0.8.0` while the base images use `0.12.0`.
