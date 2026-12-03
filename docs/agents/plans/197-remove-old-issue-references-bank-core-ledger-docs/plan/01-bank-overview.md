# Clean the bank overview

In the opening paragraph, keep the ownership sentence unchanged. Delete the whole build schedule,
from "Built by Epic #26" through "(Calendar views, still open)." Every issue in it is closed, so
nothing replaces it, including the `#77` "still open" claim.

Replace "Provider bills (a provider holding N recurring / one-off bills) came with Epic #119." with
"A provider holds N provider bills, each recurring or one-off."

Delete the `## Differences from the original spec` section in full. Its facts (the `/api` prefix and
the owner lookup indexes) are already stated under `## Bank ownership contract`, and its last bullet
is only a pointer.

Leave the deferred note with the #93 and #94 links untouched.

## Files to Change
- `docs/agents/modules/bank.md` — remove the schedule, restate the provider-bill definition, delete
  the spec comparison section.
