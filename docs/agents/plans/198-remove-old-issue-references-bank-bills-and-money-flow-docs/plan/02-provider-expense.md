# provider-expense.md

This file has no history issue link. Its five links (#86, #89, #96, #97, #140) are all open, so
leave them alone. The work here is the comparison section, one of whose facts is not stated
anywhere else, and the word "former" on a live rule.

Edits:

1. **Relocate the mark timestamp, then delete the section. Both go in one commit.**
   - Under `### Marking as sent` (~line 109), add the fact to the bullet about re-marking or to
     the first bullet, which stamps `sentToAccountantAt`. Suggested wording, appended to the
     first bullet: "The timestamp is truncated to whole seconds, as stored by the `DATETIME`
     column, so the reply matches what is read back later."
   - Delete `## Differences from the original spec` (~lines 186-190) in full. Its CRLF bullet is
     already stated in the CSV format description (~line 95: "**CRLF** line endings"), so
     nothing else has to move. Leave exactly one trailing newline after `## Deferred`.
2. **Rules, nested body (~line 53).** Change "any other key (including a former schedule field
   such as `due_day`) → `400`" to "any other key (including a schedule field such as `due_day`)
   → `400`".

## Files to Change

- `docs/agents/modules/bank/provider-expense.md`: move the mark-timestamp statement into
  `### Marking as sent`, delete `## Differences from the original spec`, and drop "former" from
  the nested-body rule.
