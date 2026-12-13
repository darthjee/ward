# Create the deployment sub-docs

Create `docs/agents/deployment/` and move each block of sections from
`docs/agents/deployment.md` into its sub-doc verbatim. Headings keep their levels, so the
GitHub anchors (`#images`, `#job-images`, `#provisioning-checklist`,
`#circleci-project-variables`, ...) survive in their new files.

Each sub-doc has this shape:

1. `# Deployment — <Topic>` title (`Pipeline`, `Render`, `SSH host`, `Security`, `Releasing`).
2. A one-line context sentence ending with "Part of [Deployment](../deployment.md)."
3. A "change it in the same PR as ..." note for the source files it describes:
   - `pipeline.md`: `.circleci/config.yml`, `bin/image.sh`
   - `render.md`: `scripts/deploy.sh`, `scripts/render.sh`, `backend/bin/server.sh`
   - `ssh-host.md`: `.circleci/config.yml`
   - `security.md`: `.circleci/config.yml`
   - `releasing.md`: `.circleci/config.yml`, `bin/image.sh`
4. The moved sections.

Rewrite the relative links inside the moved sections for the new folder depth:

- `render.md`: `architecture/infra.md#migrations-on-production-boot` ->
  `../architecture/infra.md#migrations-on-production-boot`
- `security.md`: `architecture/caching.md` -> `../architecture/caching.md`
- `releasing.md`: `environment-variables.md#4-circleci-project-variables-deploy-pipeline` and
  `environment-variables.md#1-backend-application-runtime` -> prefix with `../`
- `ssh-host.md`: the in-page `[CircleCI project variables](#circleci-project-variables)` (the
  section now lives elsewhere) -> `releasing.md#circleci-project-variables`
- In-page anchors that stay in the same file need no change: `#images` and `#job-images`
  (pipeline), and `#circleci-project-variables` in the provisioning checklist (releasing).

## Files to Change
- `docs/agents/deployment/pipeline.md` — new; Triggers, Job graph, Images
- `docs/agents/deployment/render.md` — new; Render (backend)
- `docs/agents/deployment/ssh-host.md` — new; SSH host (proxy and frontend)
- `docs/agents/deployment/security.md` — new; Security
- `docs/agents/deployment/releasing.md` — new; Releasing a version, CircleCI project variables, Provisioning checklist, First-release checks
