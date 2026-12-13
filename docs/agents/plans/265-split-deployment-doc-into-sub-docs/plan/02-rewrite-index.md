# Turn deployment.md into an index

Cut the moved sections out of `docs/agents/deployment.md`. Keep:

- the title and intro paragraph, including the source-file sync list (`.circleci/config.yml`,
  `bin/image.sh`, `scripts/deploy.sh`, `scripts/render.sh`, `backend/bin/server.sh`) and the
  "change it in the same PR" sentence. Reword it to cover this page and its parts.
- the "see also" links to `architecture/infra.md` and `environment-variables.md` (the paths
  stay unchanged, since the index stays at the same depth)
- `## Overview`, unchanged (its `cache-warmer.md` link stays valid)
- `## Reference`, unchanged

Add a `## Parts` table after `## Overview`, in the style of `modules/auth.md`. Each row links a
sub-doc and says what it covers: [Pipeline](deployment/pipeline.md),
[Render](deployment/render.md), [SSH host](deployment/ssh-host.md),
[Security](deployment/security.md), [Releasing](deployment/releasing.md).

## Files to Change
- `docs/agents/deployment.md` — becomes the index (intro, Overview, Parts table, Reference)
