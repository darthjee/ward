import type { INestApplication } from '@nestjs/common';
import type request from 'supertest';
import type { CreateAccount } from './account-type-e2e.js';
import { type Body, uniqueName } from '../bank-e2e.js';
import { ALICE, base, createAccount, send } from '../build-bank-test-app.js';
import type { InMemoryBankRepos } from '../in-memory/in-memory-bank-repos.js';

// The request helpers every account-type spec (provider-expense, investment, debt) builds:
// `accountTypeSpec` replaces the specs' local `createX` / `patch` / `detailsOf` closures and is
// what the shared scenarios in `account-type-scenarios.ts` / `account-type-validation.ts` take.

/** The account types with a nested details object. */
export type AccountType = 'provider_expense' | 'investment' | 'debt' | 'credit_card';

/** The in-memory details table of an account type. */
export interface DetailsTable<D extends { accountId: number }> {
  rows: D[];
  findCalls: number;
}

/** Options of {@link accountTypeSpec}. */
export interface AccountTypeSpecOptions<D extends { accountId: number }> {
  /** The POST `type`, the `?type=` value and the nested body key. */
  type: AccountType;
  /** The label prefixed to generated account names, e.g. `Loan`. */
  seed: string;
  /** Picks the type's details table out of the in-memory repositories. */
  details: (repos: InMemoryBankRepos) => DetailsTable<D>;
  /** The amount / description of the transaction `addTransaction` posts. */
  transaction: Body;
  /** The spec's app (read lazily: it is assigned in the spec's `beforeAll`). */
  getApp: () => INestApplication;
  /** The spec's in-memory repositories (read lazily, like `getApp`). */
  getRepos: () => InMemoryBankRepos;
}

/** The request helpers of one account-type spec, built by {@link accountTypeSpec}. */
export interface AccountTypeSpec<D extends { accountId: number }> {
  type: AccountType;
  getApp: () => INestApplication;
  getRepos: () => InMemoryBankRepos;
  /** Creates an account of the type (a unique name, as Alice by default). */
  create: CreateAccount;
  /** The account's detail path in the owner context. */
  accountPath: (orgId: number | null, id: number) => string;
  /** PATCHes the account as Alice. */
  patch: (orgId: number | null, id: number, body: Body) => request.Test;
  /** Archives the account as Alice. */
  archive: (orgId: number | null, id: number) => request.Test;
  /** The account's details row, if any. */
  detailsOf: (id: number) => D | undefined;
  /** The type's details table. */
  detailsTable: () => DetailsTable<D>;
  /** Posts the type's transaction (dated 2026-01-02) on the account as Alice. */
  addTransaction: (orgId: number | null, id: number) => request.Test;
}

/**
 * Builds the request helpers of an account-type spec.
 * @param {AccountTypeSpecOptions} opts - The type, name seed, details table, transaction and getters.
 * @returns {AccountTypeSpec} The helpers.
 */
export function accountTypeSpec<D extends { accountId: number }>(opts: AccountTypeSpecOptions<D>): AccountTypeSpec<D> {
  const prefixed = (orgId: number | null, id: number, suffix: string): string => `${base(orgId)}/accounts/${id}${suffix}`;
  const detailsTable = (): DetailsTable<D> => opts.details(opts.getRepos());

  return {
    type: opts.type,
    getApp: opts.getApp,
    getRepos: opts.getRepos,
    create: (orgId, fields = {}, user = ALICE) =>
      createAccount(opts.getApp(), user, orgId, { type: opts.type, name: uniqueName(opts.seed), ...fields }),
    accountPath: (orgId, id) => prefixed(orgId, id, '.json'),
    patch: (orgId, id, body) => send(opts.getApp(), 'patch', prefixed(orgId, id, '.json'), ALICE, body),
    archive: (orgId, id) => send(opts.getApp(), 'post', prefixed(orgId, id, '/archive.json'), ALICE),
    detailsOf: (id) => detailsTable().rows.find((row) => row.accountId === id),
    detailsTable,
    addTransaction: (orgId, id) =>
      send(opts.getApp(), 'post', prefixed(orgId, id, '/transactions.json'), ALICE, { date: '2026-01-02', ...opts.transaction }),
  };
}
