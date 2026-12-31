# Calendar statement entries

With `credit_card` in `SECTION_BY_TYPE` (step 2), the existing code already names the entry by
the card, links to its detail, pays / skips / undoes through the account routes and omits
`record_charge` (`CHARGE_KINDS` is unchanged). This step pins that with specs and updates texts.

- Empty-state hint in the list view: mention credit cards with a statement cycle.
- JSDoc that lists occurrence kinds or route choices gains `credit_card`.
- Specs: entry name, link, amount (and `null` amount), date and status in list and month / agenda;
  Pay prefill (expected amount, today, default paying account or empty) and no charge checkbox;
  `paymentBody` drops `record_charge`; Skip sends only `{ status: 'skipped' }`; Undo uses the
  account route; 409 reloads; 422 keeps the dialog with its values; 404 reloads; no charge
  warning on card undo.

## Files to Change

- `frontend/assets/js/components/resources/bank/calendar/pages/helpers/BankCalendarListHelper.jsx`
- `frontend/assets/js/components/resources/bank/calendar/common/CalendarEntry.jsx` (JSDoc)
- `frontend/assets/js/components/resources/bank/calendar/common/controllers/CalendarActionsController.js` (JSDoc)
- `frontend/assets/js/client/bank/CalendarClient.js` (JSDoc)
- Specs under `frontend/specs/assets/js/client/bank/CalendarClientSpec.js` and
  `frontend/specs/assets/js/components/resources/bank/calendar/`: `CalendarEntrySpec.js`,
  `PayFormSpec.js`, `payFieldsSpec.js`, `CalendarActionsControllerSpec.js`,
  `MonthGridSpec.js`, `BankCalendarListHelperSpec.js`
