# Introduction correction (separate commit)

After steps 02-05 are committed as the pure move, make the one content change in its own
commit: the introduction of `docs/agents/backend/routes/auth.md` names both authenticated
account routes. Change

```text
...; plus the authenticated `PATCH /auth/account.json`) and
```

to

```text
...; plus the authenticated `GET /auth/account.json` and `PATCH /auth/account.json`) and
```

re-wrapping the paragraph only as far as needed to stay near 100 columns. No other hunk in this
commit. Record it in the PR description as a separate item ("Introduction correction"), apart
from the pure move.

## Files to Change

- `docs/agents/backend/routes/auth.md` — introduction lists `GET /auth/account.json` next to
  `PATCH /auth/account.json`.
