# Plan: Move the frontend API core to client/api/ and document the new layout

Issue: [376-move-the-frontend-api-core-to-client-api-and-document-the-new-layout.md](../../issues/376-move-the-frontend-api-core-to-client-api-and-document-the-new-layout.md)

## Overview
Last sub-issue of Epic #372. Move the four HTTP-core files (`ApiClient.js`, `ApiError.js`,
`isSessionExpired.js`, `pickDefined.js`) from `frontend/assets/js/client/` into `client/api/`,
move their six specs into `specs/assets/js/client/api/` (the three `ApiClient` specs into
`api/ApiClient/`), update every import and JSDoc reference, then document the finished
`client/` layout. Pure move, no behaviour change.

See [frontend.md](frontend.md) for the full plan.
