# Plan: Split deployment doc into sub-docs

Issue: [265-split-deployment-doc-into-sub-docs.md](../../issues/265-split-deployment-doc-into-sub-docs.md)

## Overview

Split the 400-line `docs/agents/deployment.md` into a short index plus five topic sub-docs under
`docs/agents/deployment/` (`pipeline.md`, `render.md`, `ssh-host.md`, `security.md`,
`releasing.md`). Then repoint every reference to the most specific sub-doc. This is docs-only
work in the architect's own scope, so no specialist agent is involved.

## Context

- `AGENTS.md` caps files at 300 lines, and `deployment.md` has 400.
- Precedent: #209 (`modules/bank/bills.md` + `modules/bank/bills/`), #264
  (`modules/auth.md` + `modules/auth/`, each part opening with a one-line context sentence that
  links back, e.g. "Part of the [Auth module](../auth.md).").
- Section to sub-doc mapping (current line ranges in `deployment.md`):

| Sub-doc | Sections | Lines |
|---|---|---|
| `deployment/pipeline.md` | `## Triggers`, `## Job graph` (+ `### Job images`), `## Images` (+ 4 subsections) | 30-125 |
| `deployment/render.md` | `## Render (backend)` (Build, Start, Deploy, Executor and hardening) | 126-168 |
| `deployment/ssh-host.md` | `## SSH host (proxy and frontend)` (7 subsections) | 169-261 |
| `deployment/security.md` | `## Security` (4 subsections) | 262-296 |
| `deployment/releasing.md` | `## Releasing a version`, `## CircleCI project variables`, `## Provisioning checklist`, `## First-release checks` | 297-395 |

- The index keeps lines 1-29 (title, intro with the source-file sync list, the two "see also"
  links, `## Overview`) and `## Reference` (396-400), and adds a `## Parts` table.

## Steps

- [01 — Create the deployment sub-docs](plan/01-create-sub-docs.md)
- [02 — Turn deployment.md into an index](plan/02-rewrite-index.md)
- [03 — Update references and verify](plan/03-update-references.md)

## Notes

- No CI job checks docs, so there is nothing to run in Docker. The checks are manual: `wc -l`
  on every file, and grep for links and anchors (step 03).
- `.claude/agents/*` and `.github/agents/*` mention "deployment scripts" but never link
  `deployment.md`, so they need no change. Plan and issue files under `docs/agents/plans/` and
  `docs/agents/issues/` are historical and are not rewritten.
- Keep the content unchanged in substance. Only link paths, the new opening sentences, and
  the per-sub-doc "change it in the same PR" notes are new text.
