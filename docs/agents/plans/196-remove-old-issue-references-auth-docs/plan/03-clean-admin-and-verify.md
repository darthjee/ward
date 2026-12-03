# Clean up admin.md and verify

In the `POST /admin/users/search.json` note, remove the words "since #47" so the clause reads
"(`status.json` also returns `userId` in its logged-in answer, but the admin page keeps using
`currentUserId`)". Re-wrap the lines. Re-scan the whole file for other `#N` or issue links (the
planning scan found only this one).

Then run the verification checklist over the three files:

1. Issue and pull-request URLs (`github.com/darthjee/(ward|citadel|kerghan)/(issues|pull)/`):
   the only hits are open `darthjee/ward` epics in `organizations.md`, none in the other two.
2. Plain `#N` text (outside link labels of the open epics and anchor fragments): zero hits.
3. `Kerghan`, `Citadel` (case-insensitive) and `original spec`: zero hits.
4. `organizations.md` still has all 14 link occurrences to #82, #83, #84, #93, #94 and #95,
   unchanged.
5. `organizations.md` still says organizations are reusable by any module and roles are enforced,
   and that registration creates no organization.
6. `user-approval.md` still states refresh-token storage, no default user and the `WARD_` prefix.
7. `admin.md` still states the `userId` behaviour, undated.
8. Read each page top to bottom for dangling references; compare links before and after, so no
   non-issue external link is lost outside the deleted sections.
9. Search the repository for anchor links to `organizations.md#differences-from-the-original-spec`
   and `user-approval.md#reference`: none expected (none existed at planning time).
10. Check headings, tables and lists render correctly.

## Files to Change
- `docs/agents/backend/routes/admin.md` — drop "since #47" from the search endpoint note.
