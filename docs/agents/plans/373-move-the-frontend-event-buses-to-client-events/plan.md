# Plan: Move the frontend event buses to client/events/

Issue: [373-move-the-frontend-event-buses-to-client-events.md](../../issues/373-move-the-frontend-event-buses-to-client-events.md)

## Overview
Move the three `window`-event buses and their specs into `client/events/`, then update every import, JSDoc reference and architecture doc that uses the old paths. Pure move, with no behaviour change.

See [frontend.md](frontend.md) for the full plan.
