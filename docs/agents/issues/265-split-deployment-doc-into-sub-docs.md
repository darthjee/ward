# Issue: Split deployment doc into sub-docs

## Description

`docs/agents/deployment.md` is 400 lines long, above the 300-line limit (`AGENTS.md`). Split it into a short index doc plus a sibling folder of topic sub-docs, following the precedent of #209 (`modules/bank/bills.md` + `modules/bank/bills/`).

Parent epic: #262. Owned by the architect agent. Docs-only: no code changes.

## Problem

At 400 lines the doc is hard to read and expensive to load as agent context, and it breaks the 300-line cap the project applies to its files.

## Expected Behavior

- `docs/agents/deployment.md` becomes an index doc that keeps the intro (including the list of source files the docs must stay in sync with), the **Overview**, links to each sub-doc, and the **Reference** section.
- Its other sections move, unchanged in substance, into `docs/agents/deployment/`:

| Sub-doc | Sections moved (approx. size) |
| --- | --- |
| `deployment/pipeline.md` | Triggers, Job graph (incl. Job images), Images (Base-image matrix, Versioning, Not published, Where `deploy_frontend.sh` comes from) — ~96 lines |
| `deployment/render.md` | Render (backend): Build, Start, Deploy, Executor and hardening — ~43 lines |
| `deployment/ssh-host.md` | SSH host (proxy and frontend): Staging directory, `setup_ssh`, `deploy_frontend.sh` actions, Proxy uploads, Frontend upload, Release swap, Rollback — ~93 lines |
| `deployment/security.md` | Security: Host-key pinning, Where each secret lives, SSH key and paths, Cache — ~35 lines |
| `deployment/releasing.md` | Releasing a version, CircleCI project variables, Provisioning checklist, First-release checks — ~99 lines |

- Each sub-doc opens with a one-line context sentence linking back to the index, and keeps the "change it in the same PR as …" note for the source files it describes.

## Acceptance criteria

- Every resulting file (index and sub-docs) is under 300 lines.
- No content is lost: every section of the original lives in the index or in exactly one sub-doc.
- All references are updated with no broken links or anchors, notably:
  - `AGENTS.md` (docs table row), `docs/agents/index.md`, `docs/agents/summary.md`, `docs/agents/architecture.md`;
  - anchored links: `architecture/infra.md` → `deployment.md#images` (now `deployment/pipeline.md#images`), `environment-variables.md` → `deployment.md#provisioning-checklist` (now `deployment/releasing.md#provisioning-checklist`);
  - plain mentions in `environment-variables.md`, `folder-structure.md`, `cache-warmer.md`, `specs.md`, `architecture/infra.md` pointed at the most specific sub-doc where it helps;
  - `.claude/agents/*` and `.github/agents/*` references, if any;
  - relative links inside moved sections (e.g. `architecture/infra.md`, `environment-variables.md`, `cache-warmer.md`) rewritten for the new folder depth (`../`).
- Docs-only change: no code changes.
