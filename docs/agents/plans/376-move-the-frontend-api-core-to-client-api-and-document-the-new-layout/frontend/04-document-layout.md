# Document the new layout

Docs are in the architect's scope (see Notes in [frontend.md](../frontend.md)).

Paths of the moved files:
- `docs/agents/architecture/frontend.md`: in the `client/` entry of the directory-layout tree,
  replace the root `ApiClient, ApiError,` and `pickDefined.js (…)` lines with an `api/`
  entry (`ApiClient`, `ApiError`, `isSessionExpired`, `pickDefined` — drops undefined keys from
  request bodies), listed alongside `auth/`, `bank/`, `events/`.
- `docs/agents/architecture/frontend/api-errors.md` (lines ~7 and ~21): `client/ApiClient.js`,
  `client/ApiError.js`, `client/isSessionExpired.js` become `client/api/…`.
- `docs/agents/architecture/frontend/auth-flow.md` (line ~28): `client/ApiClient.js` becomes
  `client/api/ApiClient.js`.

The finished layout:
- `docs/agents/contributing.md`, `### Frontend (frontend/)`: add a bullet describing the
  `client/` folders — `api/` (HTTP core), `auth/`, `bank/`, `events/`, and one folder per future
  domain module (`client/<module>/<Name>Client.js`) — and that specs mirror them. Add the spec
  folder rule: a source file with two or more specs gets a spec folder named after it
  (e.g. `specs/assets/js/client/api/ApiClient/`), spec file names do not change, a source file
  with one spec gets no folder. State that spec folders are only applied to `client/` so far.
- `docs/agents/architecture/frontend.md` line ~83: replace "one spec per source file" with
  wording that allows a per-source spec folder when a source file has two or more specs
  (link to `contributing.md`).
- Replace `client/<Name>Client.js` with `client/<module>/<Name>Client.js` in:
  `docs/agents/architecture/frontend.md` (line ~6), `docs/agents/architecture/modular-pattern.md`
  (line ~204), `docs/agents/folder-structure.md` (line ~8), `docs/agents/flow.md` (line ~26),
  `.claude/agents/frontend.md` (line ~39), `.github/agents/frontend.agent.md` (line ~39).

Finish by searching `AGENTS.md`, `docs/agents/` (except `issues/` and `plans/`),
`.claude/agents/` and `.github/agents/` for `client/ApiClient`, `client/ApiError`,
`client/isSessionExpired`, `client/pickDefined` and `client/<Name>Client`; no hit may remain.
`docs/agents/architecture/infra.md` only mentions the bare `ApiClient.js` and can stay.

## Files to Change
- `docs/agents/architecture/frontend.md` — `client/` tree, "one spec per source file", `client/<module>/<Name>Client.js`
- `docs/agents/architecture/frontend/api-errors.md` — moved paths
- `docs/agents/architecture/frontend/auth-flow.md` — moved path
- `docs/agents/contributing.md` — frontend `client/` layout and spec-folder rule
- `docs/agents/architecture/modular-pattern.md` — `client/<module>/<Name>Client.js`
- `docs/agents/folder-structure.md` — `client/<module>/<Name>Client.js`
- `docs/agents/flow.md` — `client/<module>/<Name>Client.js`
- `.claude/agents/frontend.md` — `client/<module>/<Name>Client.js`
- `.github/agents/frontend.agent.md` — `client/<module>/<Name>Client.js`
