# Update references and verify

Repoint links to the new layout, using the most specific sub-doc where it helps:

- `docs/agents/architecture/infra.md:154`: `../deployment.md#images` ->
  `../deployment/pipeline.md#images`.
- `docs/agents/architecture/infra.md:238` (`deploy_frontend.sh` row, about `setup_ssh` and
  host-key pinning): `../deployment.md` -> `../deployment/ssh-host.md`. Line 9 stays on the
  index `../deployment.md`.
- `docs/agents/environment-variables.md:123`: `deployment.md#provisioning-checklist` ->
  `deployment/releasing.md#provisioning-checklist`, and fix the "in `deployment.md`" wording.
- `docs/agents/environment-variables.md:128` ("Render builds it"): ->
  `docs/agents/deployment/render.md`. Line 145 (CircleCI project settings): ->
  `docs/agents/deployment/releasing.md`.
- `docs/agents/folder-structure.md:13` (where `deploy_frontend.sh` comes from): ->
  `docs/agents/deployment/pipeline.md`.
- `docs/agents/cache-warmer.md:58` (no warm-up job in the pipeline): ->
  `deployment/pipeline.md`.
- `docs/agents/specs.md:152`: keep `deployment.md` (the index is the right target for the
  whole area).
- `docs/agents/index.md:50`: keep `[Deployment](deployment.md)` and add nested bullets for
  the five sub-docs (`deployment/pipeline.md`, `render.md`, `ssh-host.md`, `security.md`,
  `releasing.md`), matching how `index.md` already lists the `modules/auth/` and
  `modules/bank/bills/` parts.
- `AGENTS.md:127`, `docs/agents/summary.md:79`, `docs/agents/architecture.md:29`: keep the
  link to `deployment.md` (the index). Their descriptions still hold, so touch them only if
  wording needs to say the topics now live in sub-docs.

Verify:

- Run `wc -l docs/agents/deployment.md docs/agents/deployment/*.md`. Every file must be under 300 lines.
- Every original `##`/`###` heading appears exactly once across the index and the sub-docs.
  Compare `grep '^#'` output against `git show HEAD:docs/agents/deployment.md`.
- `grep -rn 'deployment\.md#'` across `docs/agents` (excluding `plans/` and `issues/`),
  `AGENTS.md`, `.claude/` and `.github/` returns no anchor that now lives in a sub-doc.
- Every relative link in `docs/agents/deployment/*.md` resolves to an existing file, from the
  sub-doc's own folder.

## Files to Change
- `docs/agents/architecture/infra.md` — anchored link to `#images`, `deploy_frontend.sh` row link
- `docs/agents/environment-variables.md` — `#provisioning-checklist` anchor, plain mentions
- `docs/agents/folder-structure.md` — plain mention -> `deployment/pipeline.md`
- `docs/agents/cache-warmer.md` — link -> `deployment/pipeline.md`
- `docs/agents/index.md` — nested bullets for the five sub-docs
- `AGENTS.md`, `docs/agents/summary.md`, `docs/agents/architecture.md` — description touch-ups only if needed
