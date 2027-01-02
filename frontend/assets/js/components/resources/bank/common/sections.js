/** Section base of the Accounts submenu (regular accounts). */
export const ACCOUNTS_BASE = '/bank/accounts';

/** Section base of the Debts submenu (debt accounts). */
export const DEBTS_BASE = '/bank/debts';

/** Section base of the Investments submenu (investment accounts). */
export const INVESTMENTS_BASE = '/bank/investments';

/** Section base of the Providers submenu (provider-expense accounts). */
export const PROVIDERS_BASE = '/bank/providers';

/** Section base of the Credit cards submenu (credit-card accounts). */
export const CREDIT_CARDS_BASE = '/bank/credit-cards';

/** Section base of each account type that has a frontend submenu. */
export const SECTION_BY_TYPE = new Map([
  ['regular', ACCOUNTS_BASE],
  ['debt', DEBTS_BASE],
  ['investment', INVESTMENTS_BASE],
  ['provider_expense', PROVIDERS_BASE],
  ['credit_card', CREDIT_CARDS_BASE],
]);

/** Account type shown by each section base. */
export const TYPE_BY_SECTION = new Map([...SECTION_BY_TYPE].map(([type, base]) => [base, type]));

/** Section base of the one-off bill pages (no list: bills belong to their provider). */
export const BILLS_BASE = '/bank/bills';

/** Section base of the Calendar pages (list view and month view). */
export const CALENDAR_BASE = '/bank/calendar';

/** Section base of the Scheduled transfers pages (recurring transfer schedules). */
export const TRANSFER_SCHEDULES_BASE = '/bank/transfer-schedules';

/** Section base of the Categories pages (transaction categories). */
export const CATEGORIES_BASE = '/bank/categories';

/** Path of the personal in-app reminder inbox (no organization form). */
export const REMINDER_NOTIFICATIONS_BASE = '/bank/reminder-notifications';
