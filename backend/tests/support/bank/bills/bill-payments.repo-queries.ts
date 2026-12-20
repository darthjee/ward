import type { InMemoryBankRepos } from '../in-memory/in-memory-bank-repos.js';

// Readers of the in-memory repos for the bill-payments e2e specs; they take `repos` explicitly so
// the builders in `bill-payments.fixtures.ts` stay free of it.

export const recurringOf = (repos: InMemoryBankRepos, providerId: number) =>
  repos.bills.rows.filter((row) => row.providerAccountId === providerId && row.kind === 'recurring');
// The id of the provider's only recurring bill (added by `provider()`).
export const billOf = (repos: InMemoryBankRepos, providerId: number): number => recurringOf(repos, providerId)[0].id;
export const ledgerOf = (repos: InMemoryBankRepos, accountId: number) =>
  repos.transactions.rows.filter((row) => row.accountId === accountId).map(({ date, amount, description }) => ({ date, amount, description }));
