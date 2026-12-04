# Split auth routes docs

## Problem

`docs/agents/backend/routes/auth.md` is the per-endpoint reference for the `auth` domain. It covers 18 endpoints served by three controllers — `AuthController`, `AuthorizationRequestController` and `OrganizationController` — and it is the deepest of the three route pages: where `docs/agents/backend/routes/bank.md` grew wide (ten controllers, each with a short table), this one grows deep, because every endpoint opens its own `###` section with a two-column `Property | Value` table, followed by the business rules of that single route.

The weight is unevenly distributed. `AuthController` alone accounts for 9 of the 18 endpoints, so the page cannot be split by controller without leaving a nine-route part behind. The variance lives at the level of the flow, not the controller:

- `POST /auth/login.json` carries a case table (wrong password, `denied`, `pending`, `approved`).
- `POST /auth/refresh.json` carries a five-step check order.
- `POST /auth/status.json` carries a caller-by-response table.
- `POST /auth/authorization-requests/:uuid/poll.json` carries the winning-poll rules and the lazy expiry rule.
- `POST /auth/authorization-requests/:uuid/authorize.json` carries the reason every business rejection collapses into `400`.

A reader who only needs the shape of `POST /auth/refresh.json` loads every one of those. The page costs more context than the question it answers, and it grows whenever any single route changes.

There is also a content defect to fix while the text is being moved: the introduction lists the `AuthController` routes as "login, register, refresh, logoff, status, recover, reset-password — all `@Public()`; plus the authenticated `PATCH /auth/account.json`". `GET /auth/account.json` exists in the `## Account routes` section of the same page and is also authenticated, but the introduction does not name it.

The goal is a pure move: no route text rewritten, no rule dropped, plus the one introduction correction called out separately.

## Current behaviour (reference)

| Location | Behaviour today |
|---|---|
| [docs/agents/backend/routes/auth.md](https://github.com/darthjee/ward/blob/main/docs/agents/backend/routes/auth.md) | Single page holding 18 endpoints of three controllers, plus the four cross-cutting sections: `## Shared behavior` (`### Gate 401`, `### Error codes`, `### Cache policy`), `## Access token cookie` and `## Source files` |
| Same page, introduction | Names the `AuthController` routes and the authenticated `PATCH /auth/account.json`, but omits the authenticated `GET /auth/account.json` that the `## Account routes` section documents |
| [docs/agents/backend/routes.md](https://github.com/darthjee/ward/blob/main/docs/agents/backend/routes.md) | Lists `[Auth](routes/auth.md)` with a one-line summary; the page is treated as a single unit. Its closing paragraph already states a splitting rule: a split page uses `<domain>.md` plus `<domain>/<part>.md`, "one part per controller or tightly coupled controller pair" |
| [docs/agents/index.md](https://github.com/darthjee/ward/blob/main/docs/agents/index.md) | The `Routes` block already lists `backend/routes/auth.md`, so no entry is missing here |
| docs/agents/backend/routes/auth.md (internal) | `#gate-401` is referenced once, from the `## Organization routes` bullet list; the introduction links `#organization-routes` |
| Inbound anchored links from other pages | `backend/routes/admin.md:109` → `auth.md#post-authreset-passwordjson`; `modules/auth/organizations.md:9` → `#organization-routes`; `modules/auth/organizations.md:72` → `#patch-orgsorgidjson`; `modules/auth.md:94` → `#organization-routes`; `specs.md:75` and `specs.md:79` → `#organization-routes`. All of these anchors move to a part |
| Inbound plain links (no anchor) | `modules/auth.md` (lines 15, 41, 124, 267), `modules/auth/user-approval.md` (17, 90), `summary.md:48`, `index.md:27` — they keep resolving to the index and need no change |

## Proposal

New file layout under `docs/agents/backend/routes/`:

```text
docs/agents/backend/routes/
├── auth.md                        # index: introduction, shared behavior, access token cookie, source files
├── auth/
│   ├── sessions.md
│   ├── password-recovery.md
│   ├── device-authorization.md
│   ├── account.md
│   └── organizations.md
├── admin.md
└── bank.md                        # + bank/ parts, per #205
```

### Semantics

1. The split is by flow, not by controller. Three controllers are not enough granularity, because `AuthController` owns half the endpoints.
2. Each part owns one flow and the endpoints that belong to it:

| Part | Receives | Endpoints |
|---|---|---|
| `auth/sessions.md` | `POST /auth/login.json`, `POST /auth/register.json`, `POST /auth/refresh.json`, `DELETE /auth/logoff.json`, `POST /auth/status.json` | 5 |
| `auth/password-recovery.md` | `POST /auth/recover.json`, `POST /auth/reset-password.json` | 2 |
| `auth/device-authorization.md` | `POST /auth/authorization-requests.json`, `POST /auth/authorization-requests/:uuid/poll.json`, `POST /auth/authorization-requests/mine.json`, `POST /auth/authorization-requests/:uuid/authorize.json`, `POST /auth/authorization-requests/:uuid/deny.json` | 5 |
| `auth/account.md` | `GET /auth/account.json`, `PATCH /auth/account.json` | 2 |
| `auth/organizations.md` | `GET /orgs.json`, `POST /orgs.json`, `GET /orgs/:orgId.json`, `PATCH /orgs/:orgId.json` | 4 |

3. `auth.md` becomes the index. It keeps the introduction (with the controller-to-service map), `## Shared behavior` with all three subsections, `## Access token cookie` and `## Source files`, plus a link table to the five parts.
4. `auth/organizations.md` is a part rather than index content, because those routes are mounted on `/orgs` and not under `/auth`, and because the rules behind them already live in `docs/agents/modules/auth/organizations.md`.
5. `## Source files` stays in the index: it lists the files of all three controllers and is consulted from every part.

### Movement rules

- Pure move. Every table row, JSON block and prose sentence lands in exactly one destination, unchanged, apart from heading levels and the relative-link prefixes.
- Endpoint headings move up one level: `### POST /auth/login.json` under `## Endpoints` becomes `## POST /auth/login.json` at the top of its part. The generated anchor text is unchanged, so `#post-authloginjson` still resolves.
- The `## Endpoints` heading disappears; the part's own heading and intro sentence replace it.
- The `## Organization routes` shared-behaviour bullet list moves with the four organization endpoints into `auth/organizations.md`, becoming the part's introduction.
- Nothing from `docs/agents/modules/auth.md` is merged in, and no prose is deleted here. Pruning the overlap with the module pages is a separate change.

### Anchor policy

- Cross-cutting anchors stay in the index and keep their names: `#shared-behavior`, `#gate-401`, `#error-codes`, `#cache-policy`, `#access-token-cookie`.
- `#gate-401` stays in the index. Its only reference today is the `## Organization routes` bullet list, which moves to `auth/organizations.md`, so that reference becomes `../auth.md#gate-401`.
- `#organization-routes` moves with its content into `auth/organizations.md`. The introduction's own `[Organization routes](#organization-routes)` link becomes `auth/organizations.md`.
- A reference from one part to content in another part links to that part plus its anchor, never to the index.
- `### Error codes` stays in the index as one whole table, including the two admin codes (`USER_NOT_PENDING`, `CANNOT_DENY_SELF`) and the existing cross-link to `admin.md`. Those codes are thrown by admin routes, and the table is the only place that maps them.

### Introduction correction (separate from the move)

The introduction gains `GET /auth/account.json` in the list of authenticated routes, next to `PATCH /auth/account.json`. This is the only content change in the issue and is recorded as its own item in the PR description, separate from the pure-move commit.

### Entry links

- `docs/agents/backend/routes.md`: the Auth entry lists the index plus the five parts, one line per part, in the same nested style as the Bank entry.
- `docs/agents/backend/routes.md`: the existing splitting rule in the closing paragraph is amended so the auth split no longer contradicts it: one part per controller, tightly coupled controller pair, **or flow** when a single controller holds most of a domain's endpoints.
- `docs/agents/index.md`: no change is required, because `backend/routes/auth.md` is already listed. It does not list the five parts.
- Inbound anchored links are updated to point at the part that now holds the anchor:
  - `backend/routes/admin.md:109`: `auth.md#post-authreset-passwordjson` → `auth/password-recovery.md#post-authreset-passwordjson`.
  - `modules/auth/organizations.md:9`: `../../backend/routes/auth.md#organization-routes` → `../../backend/routes/auth/organizations.md`.
  - `modules/auth/organizations.md:72`: `../../backend/routes/auth.md#patch-orgsorgidjson` → `../../backend/routes/auth/organizations.md#patch-orgsorgidjson`.
  - `modules/auth.md:94`: `../backend/routes/auth.md#organization-routes` → `../backend/routes/auth/organizations.md`.
  - `specs.md:75` and `specs.md:79`: `backend/routes/auth.md#organization-routes` → `backend/routes/auth/organizations.md`.
- Plain links to `routes/auth.md` without an anchor stay as they are: they land on the index, which links to every part.

## Expected

- `docs/agents/backend/routes/auth.md` holds no endpoint section; it holds the introduction, shared behavior, access token cookie, source files and the link table to the five parts.
- Five files exist under `docs/agents/backend/routes/auth/`, one per flow.
- The set of `(method, path)` pairs extracted from the new file set is identical to the set extracted from the page before the split.
- The set has 18 entries, and no entry appears twice.
- Every reference to `#gate-401` resolves inside `auth.md`.
- `docs/agents/backend/routes.md` links the index and the five parts, and its splitting rule allows a split by flow.
- No link anywhere in `docs/agents/` points to an anchor of `routes/auth.md` that no longer exists there; the six inbound anchored links listed above point to their new part.
- The introduction lists both `GET /auth/account.json` and `PATCH /auth/account.json` as authenticated.
- The `### Error codes` table is intact in the index, with both admin rows and its link to `admin.md`.

## Design decisions

| Decision | Choice | Rationale |
|---|---|---|
| Granularity | By flow, five parts | The controller is not the unit that changes here: `AuthController` owns 9 of 18 endpoints, so a controller split leaves one oversized file |
| Cross-cutting content | Stays in the index | All parts need `#gate-401` and the cache rule, and `#gate-401` is referenced from two different parts |
| Organization routes | Own part under `auth/` | They are mounted on `/orgs`, and their rules live in `modules/auth/organizations.md` |
| `## Error codes` | Kept whole in the index | Two of its four rows are thrown by admin routes; splitting the table would break the only mapping |
| `## Source files` | Stays in the index | It covers all three controllers and is consulted from every part |
| Heading level of endpoints | Raised from `###` to `##` | The part's top content is the endpoint; anchors are unaffected |
| Scope of writing | Pure move, plus one flagged correction | Keeps the diff reviewable and the route inventory provable |
| General splitting rule in the hub | Amended to allow a split by flow | The rule already exists (from #205) and says "per controller"; leaving it as is would make the auth split contradict it |
| Inbound anchored links | Updated in this issue | Same as #205; otherwise six links break the moment the content moves |
| Automated link and anchor check | Separate issue | Same follow-up already recorded on #205 |

### Edge cases (pinned)

- The single `#gate-401` reference (in the organization bullet list) points to `../auth.md#gate-401` from `auth/organizations.md`, never to a copy of the section. The account and device-authorization endpoints do not link it today and do not gain a link.
- The `## Account routes` heading has no intro text of its own; it disappears like `## Endpoints`, and `auth/account.md` gets its own heading and intro sentence.
- The `## Access token cookie` section describes the session shape shared by login, register, refresh and the winning authorization poll — three parts at once — so it stays in the index and is referenced, not duplicated.
- `### Cache policy` stays in the index; parts do not restate the cache class of individual routes beyond what their own tables already say.
- `auth/sessions.md` absorbs `POST /auth/status.json`, even though it answers `loggedIn` rather than creating a session, because it is part of the same session lifecycle and shares `RefreshTokenDto`.
- A relative link such as `admin.md` becomes `../admin.md` from inside `auth/`.
- A relative link such as `../../modules/auth.md` becomes `../../../modules/auth.md` from inside `auth/`.

## Implementation notes

- Do the move as separate mechanical steps and record the inventory comparison before treating it as complete: create the five parts by moving sections, then rewrite the index.
- Fix the relative-link prefixes. Links that pointed outside the file change depth: `../../modules/...` becomes `../../../modules/...` and `../../architecture/...` becomes `../../../architecture/...`. Sibling links such as `admin.md` become `../admin.md`.
- The introduction correction is a one-line change to the index and must be the only diff hunk that is not a pure move.
- `admin.md` changes in one line only: the link at line 109 to `#post-authreset-passwordjson`. `modules/auth.md`, `modules/auth/organizations.md` and `specs.md` change only in the inbound links listed above.
- Automated verification of relative links and anchors is a separate issue; until it lands, links are checked by hand against the destinations listed above.
- The route inventory is recorded in the PR description as two lists produced by a grep over `(method, path)` pairs: one against the page before the split, one against the new file set.

## Testing

Documentation-only change, so verification replaces specs:

1. Inventory before: extract every `(method, path)` pair from `docs/agents/backend/routes/auth.md` and paste the list in the PR description. Expect 18 entries.
2. Inventory after: extract the same thing from the new file set and paste it beneath the first list.
3. Compare the two sorted lists. They must be identical, and no entry may appear twice in the new set.
4. Walk the five parts and confirm each `#gate-401` reference opens the section in `auth.md`.
5. Open `docs/agents/backend/routes.md` and confirm each of the six links (index plus five parts) opens the intended file.
6. Confirm the introduction names both `GET /auth/account.json` and `PATCH /auth/account.json`.
7. `grep -rn "routes/auth.md#\|auth.md#" docs/agents` and confirm that every remaining anchor exists in the index (`#shared-behavior`, `#gate-401`, `#error-codes`, `#cache-policy`, `#access-token-cookie`, `#source-files`), and that each of the six updated inbound links opens its target.

## Context

- Issue: [#207](https://github.com/darthjee/ward/issues/207) — "Split auth routes docs".
- Related: [#205](https://github.com/darthjee/ward/issues/205) — the same operation on `docs/agents/backend/routes/bank.md`, which established the `bank.md` plus `bank/<part>.md` layout for this documentation set.
- Affected area: documentation only — `docs/agents/backend/routes/`, the Auth entry and splitting rule in `docs/agents/backend/routes.md`, and the inbound anchored links in `backend/routes/admin.md`, `modules/auth.md`, `modules/auth/organizations.md` and `specs.md`.
- Reference docs read for this spec: `AGENTS.md`, `docs/agents/index.md`, `docs/agents/backend/routes.md`, `docs/agents/backend/routes/auth.md`, `docs/agents/backend/routes/bank.md`, plus a grep of inbound links across `docs/agents/`.
- Follow-up: a separate issue for automated verification of relative links and `#anchors` across `docs/agents/`.
