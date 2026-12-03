# Run the review checklist

Apply the checklist in the issue's `## Testing` section to the five pages:

- every remaining issue or pull request link resolves to an open issue (re-check states with `gh`);
- no plain `#N` remains outside a deferred note about an open issue;
- `bank.md` has no `Built by`, `still open`, `came with` or `Epic`, still links #93 and #94, and
  still states the ownership rule and what provider bills are;
- `bank.md`, `accounts.md`, `transactions.md` and `ui.md` have no
  `Differences from the original spec`;
- `reconciliation.md` has no `built by`, `folded` or `fold time` in the opening or the `## Deferred`
  intro;
- `accounts.md` keeps #93, #95, #177; `transactions.md` keeps #86, #87, #88, #89, #90, #96, #104,
  #175; `reconciliation.md` keeps #86, #88, #95, #175, #176, #177; `ui.md` keeps #101, #102, #141,
  #176;
- the link diff of each file shows only attribution links or links inside deleted sections removed,
  and no non-issue link lost outside those sections;
- reading `bank.md` and then the four sub-pages shows no dangling reference, contradiction or claim
  about an issue's state, and headings, tables and lists render correctly.

## Files to Change
- None expected; only fixes to the five pages if a check fails.
