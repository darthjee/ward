# Documentation

Describe the card cycle, the closing-balance rule, the decisions D1-D6 as confirmed, the payment key and the `credit_card` kind. Replace the "not implemented yet" note on statements as bills. `debt.md` needs a change only if it points to #403.

## Files to Change
- `docs/agents/modules/bank/credit-card.md`
- `docs/agents/modules/bank/bills.md`
- `docs/agents/modules/bank/bills/calendar.md`
- `docs/agents/modules/bank/bills/payments.md`
- `docs/agents/backend/routes/bank/accounts.md`
- `docs/agents/backend/routes/bank/calendar.md`
- `docs/agents/backend/routes/bank/bills.md`
- `backend/src/bank/entities/credit-card-details.entity.ts` (`billsFrom` comment, D6)
