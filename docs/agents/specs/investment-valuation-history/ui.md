# UI

All changes are on the shared investment detail and inline transaction form. Other account types
look and behave as today. New pieces are separate components, to respect the file size limit.

## History section

- Placed between the account header and the ledger. The balance, investment info, ledger and
  shortcuts stay.
- Fetch it only once the loaded account's type is `investment`, through the bank client, in both
  the personal and organization contexts.
- **Chart range** selector: **1 month**, **1 year**, **Since inception** (default) and
  **Custom**. Its label must differ clearly from the ledger's date filter, which it does not
  affect.
- The selection lives in component state, not in the URL hash.
- The selector stays visible in every state (loading, error, empty). Until Custom has a valid
  pair, the last shown result stays, and a refetch reuses the last parameters sent.

| Choice | Parameters sent |
| --- | --- |
| Since inception | none |
| 1 month, 1 year | `from` only: the same day one calendar month or year before local today, clamped to the month end |
| Custom | always both `from` and `to`, once both are filled; a reversed pair shows a form error and sends nothing; dates after local today are not offered |

- Show the currency and the effective range returned by the server, then: beginning balance,
  ending balance, net contributions, gain and return (labelled Modified Dietz).
- The chart is a step line (a balance carries forward until the next point), drawn with inline
  SVG and no new dependency. It has an accessible text label and handles a single point, all-zero
  and negative values.
- No total across currencies or accounts.

## States

| State | Shown |
| --- | --- |
| Loading | The usual "Loading…" |
| Request error | The shared bank error alert; transient errors offer Retry. The ledger stays usable |
| Empty `points` | "No history for this range." and no chart or figures |
| `before_opening_date` | Covered by the empty state |
| `zero_length_period` | Figures and chart as usual; "Return needs a period of at least two days." replaces the percentage |
| `non_positive_denominator` | Figures and chart as usual; "Return is unavailable: the average invested value in this period is zero or negative." replaces the percentage |
| History `404` | The section is hidden; the account load handles Not found |

The history is fetched again after every change that can affect it: create, edit, delete,
transfer, link, unlink and Update value, from any ledger page.

## Classified entry and edit

- The inline form on an investment account has a **Classification** selector: Application,
  Withdrawal, Yield, Other.
- A new entry starts on an empty "Choose" option and cannot be saved until one is chosen.
- **Add application** presets Application; **Add withdrawal** presets Withdrawal.
- **Update value** sends `yield`. A zero difference still posts nothing.
- Editing preloads the stored value, so it is preserved unless the user changes it. It stays
  editable on cleared rows.
- The In / Out toggle is independent of the classification.
- `classification` must be added to the client's transaction field whitelist.
- Ledger rows of an investment show the classification under the description. No filter is added.
- The transfer and link dialogs are unchanged.

## Archived accounts

The history section, range selector included, works as for an active account. Writes stay hidden
as today.

## Reference

- [Bank: UI](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/ui.md)
- [Epic #92](https://github.com/darthjee/ward/issues/92)

## Required tests

See [Frontend](testing.md#frontend).
