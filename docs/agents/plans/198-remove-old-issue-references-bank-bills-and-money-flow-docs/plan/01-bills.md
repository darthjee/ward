# bills.md

Remove the three history references (#119, #125, #56) and the plain-text `#125` / `#56`, and
delete the comparison section. Do not change the 14 open links in prose and in `## Deferred`.

Before deleting anything, read the whole file. Confirm that each bullet of
`## Differences from the original spec` is stated elsewhere on the page. The architect checked
this during planning: `paying_account` shape ~line 146, archived-provider 404 ~lines 74 and
181-183, schedule needs `billsFrom` ~line 191, `source_bill` on one-offs ~line 218.

Edits:

1. **Scope, "Every bill belongs to an account" bullet (~lines 20-22).** Delete the sentence
   "Epic [#119](...) reversed the earlier "no standalone recurring bills" decision only in that
   a provider may now hold several recurring bills." The bullet keeps
   "**Every bill belongs to an account** — there is no bill without a provider (or debt)
   account." The capacity is already stated in the bullet above ("may hold **several recurring
   bills**"), so nothing is lost. Make this a separate rewrite commit.
2. **Schedule fields, recurring provider bills (~lines 131-134).** Change "The provider itself
   carries no schedule (its seven schedule columns were dropped by [#125](...)), and there is
   no provider-level default paying account: ..." to "The provider itself carries no schedule,
   and there is no provider-level default paying account: ...". Check that no "()" or double
   space remains.
3. **Validation, path ids (~line 320).** Change "(providers use the per-bill routes since #125,
   and get the same uniform 404 here)" to "(providers use the per-bill routes, and get the same
   uniform 404 here)". If you touch that line, also re-wrap it to the file's ~100-column width.
4. **`## Differences from the original spec` (~lines 416-429).** Delete the whole section,
   heading included, which also removes #56 (link and plain text) and #119. Leave exactly one
   trailing newline after `## Deferred`.

Do not touch `## Deferred` (eleven rows) or the prose deferred notes (#86, #88, #89, #91, #96,
#98, #99, #100, #101, #103, #104, #140, #141).

## Files to Change

- `docs/agents/modules/bank/bills.md`: drop the #119 reversal sentence and the "dropped by
  #125" and "since #125" clauses, and delete `## Differences from the original spec`.
