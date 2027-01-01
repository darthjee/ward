# Product behaviour

## Channels

| Email | In-app | Result |
| --- | --- | --- |
| off | off | nothing |
| on | off | email only, as today |
| off | on | inbox item only |
| on | on | both, each on its own |

- A channel that is disabled, unavailable or failing never changes the other.
- In-app delivery needs no email address, approved-recipient lookup or mail configuration.
- The lead window (`3`, `7` or `14` days) stays **one per user** and serves both channels.

## Which occurrences

The same ones as email
([Calendar → Reminder eligibility](../../modules/bank/bills/calendar.md#reminder-eligibility)):
personal `debt`, `provider_bill` or `bill` (never `credit_card`), `open`, with
`today <= nominal_date <= today + lead_days` in UTC. Two conditions differ per channel: that
channel's preference is enabled, and that channel has not already delivered the identity. A `sent`
email does not block the inbox, and an inbox item does not block email. There is no catch-up.

## Item content

An item is a **snapshot taken when it is delivered**:

| Shown | Source |
| --- | --- |
| Bill label | Provider bill description; for a debt, the account name |
| Account label | Provider or debt account name |
| Nominal due date | The occurrence |
| Amount | Expected amount, possibly not set |
| Currency | The source account |
| Link | The Bank calendar |

No notes, tax ids, account numbers, delivery data, recipient data or owner ids.

A snapshot is chosen over a live projection: reading needs no lookup of the source, so it cannot
fail or show anything foreign when the source was deleted. It holds only data the owner could see
at delivery time. Later changes never rewrite an item.

## Edge cases

| Case | Behaviour |
| --- | --- |
| Paid, skipped, archived or deleted before delivery | No item |
| The same, after delivery | The item stays, unchanged |
| Bill or account renamed | Same identity: no new item, old labels stay |
| Due date, schedule date, provider or source changed | New identity: may create a new item; the old one stays |
| Lead window changed | No second item |
| In-app disabled | No new items; existing ones stay listed and can be marked read |
| In-app re-enabled, or an item read | No second item |
| Amount not available | `amount` is `null` |
| No items | Empty list |

## Reference

- [Issue #434](https://github.com/darthjee/ward/issues/434)
- [Calendar: reminder eligibility](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills/calendar.md#reminder-eligibility)

## Required tests

- Each row of the channel table, including a user with no email address and the in-app channel on.
- Each edge case above, and `credit_card`, organization and out-of-window occurrences.
- The stored item holds only the listed content.
