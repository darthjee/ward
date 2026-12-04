# backend/routes/bank.md

Six in-place edits and one section deletion. Line numbers are approximate.

1. **`bills_summary` (~line 185).** Change "(list only, [#133](...))" to "(list only)".
2. **Provider payload (~lines 249-252).** Make this a rewrite commit of its own. Replace
   "Since [#125](...) the provider carries no schedule: the former schedule keys
   (`expected_amount`, `charge_frequency`, `due_day`, `due_month`, `bills_from`,
   `show_in_calendar`, `paying_account`) are **absent**." with "The provider carries no
   schedule, and none of `expected_amount`, `charge_frequency`, `due_day`, `due_month`,
   `bills_from`, `show_in_calendar` or `paying_account` appears in its payload." Keep all seven
   keys and the following sentence, "The schedule lives on each provider bill ...".
3. **`400` rule (~line 261).** Change "(**including any former schedule field**, e.g.
   `provider_expense.due_day`)" to "(**including any schedule field**, e.g.
   `provider_expense.due_day`)".
4. **Account-level payment routes (~line 427).** Change "**debt accounts only** since #125:"
   to "**debt accounts only**:".
5. **Occurrence `kind` (~lines 451-453).** Drop "; `provider_bill` was named `provider` until
   [#125](...)" so the sentence ends "... or `bill` (one-off)." and `source_bill: ...` follows.
   `provider_bill` stays documented as an `OccurrenceKind` value.
6. **`:dueDate` rule (~line 496).** Change "a non-debt account (providers included since #125)
   → `404`" to "a non-debt account (providers included) → `404`".
7. **`### Removed routes` (~lines 714-724).** Delete the whole section up to, but not
   including, `### Caching`. Before deleting, confirm that its live facts are stated elsewhere:
   - debt-only account-level routes: edit 4's paragraph;
   - `400` on schedule keys: edit 3;
   - `bills.json` / `bills/:id.json` / `bills/:id/payment.json` serving one-offs only: search the
     file for the one-off bills section. If that section does not say "one-offs only", add one
     present-tense sentence there before deleting.
   - `409 PROVIDER_HAS_MULTIPLE_BILLS` "no longer exists" is pure absence: drop it, and confirm
     the code does not appear in any error table.

## Files to Change

- `docs/agents/backend/routes/bank.md`: drop the #133, #125 (three linked, two plain) and
  "former" references, rewrite the provider payload paragraph, and delete `### Removed routes`.
