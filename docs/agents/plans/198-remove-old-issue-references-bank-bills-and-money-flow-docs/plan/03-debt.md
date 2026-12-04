# debt.md

Edits:

1. **Rules, PATCH paired rules (~lines 50-53).** Remove the
   "([#50](https://github.com/darthjee/ward/issues/50))" marker, parentheses included, so the
   sentence reads "... are checked on the **stored details with the request merged on top**,
   not on the body alone. The rate is cleared by sending both `null`." Re-wrap the lines and
   check that no stray space remains.
2. **`## Differences from the original spec` (~lines 94-99).** Delete the whole section, heading
   included.
   - The first bullet links to `bills.md#differences-from-the-original-spec`, which step 01
     deletes. Removing the bullet fixes the broken anchor at its source. The paying-account
     shape it mentions is documented in `bills.md` Schedule fields for the `debt` object.
   - The second bullet ("decided during implementation (#50) and are recorded above") has no
     content of its own. The paired rules and the currency rescale stay in `### Rules`.
   - Leave exactly one trailing newline after `## Deferred`.

Do not change the four deferred rows (#91, #86, #89, #88) or the prose links to #86 (~line 69)
and #91 (~line 84).

## Files to Change

- `docs/agents/modules/bank/debt.md`: drop the #50 marker and delete
  `## Differences from the original spec`, which also removes the anchor into `bills.md`.
