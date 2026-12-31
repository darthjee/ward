# Plan: Frontend: concurrent 401s refresh the session twice and can sign the user out everywhere

Issue: [413-frontend-concurrent-401s-refresh-the-session-twice-and-can-sign-the-user-out-everywhere.md](../issues/413-frontend-concurrent-401s-refresh-the-session-twice-and-can-sign-the-user-out-everywhere.md)

## Overview
Coordinate token refreshes in the frontend API client: one shared in-progress refresh, a
stale-token check, and a Web Lock across tabs. No backend change.

See [frontend.md](frontend.md) for the full plan. The architect updates
`docs/agents/architecture/frontend/auth-flow.md` once the code is in.
