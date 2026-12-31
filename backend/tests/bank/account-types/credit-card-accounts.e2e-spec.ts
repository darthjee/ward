import type { INestApplication } from '@nestjs/common';
import { todayUtc } from '../../../src/bank/ledger-date.js';
import { describeCaching, describeUniform404 } from '../../support/bank/account-types/account-type-e2e.js';
import {
  describeArchivedAccount,
  describeDelete,
  describeList,
  describeNameUniquenessAcrossTypes,
  itLocksTheCurrencyAfterTransactions,
  itRejectsATypeChange,
} from '../../support/bank/account-types/account-type-scenarios.js';
import {
  CARD_ROUTES,
  creditCardSpec,
  DEFAULT_CARD,
  FULL_CARD,
  FULL_CARD_RESPONSE,
} from '../../support/bank/account-types/credit-card-accounts.fixtures.js';
import { CONTEXTS } from '../../support/bank/bank-e2e.js';
import { ALICE, base, buildBankTestApp, createAccount, send } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { AccountBalancesQuery } from '../../support/bank/in-memory/in-memory-ledger.query.js';
import { ownerKeysIn } from '../../support/bank/owner-matrix.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// Credit card accounts: the generic account routes with `type: credit_card` and a nested
// `credit_card` object, in both owner contexts. The nested-object validation, the paying account
// and the logging guard live in `credit-card-accounts.validation.e2e-spec.ts`.

describe('credit card accounts (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  const spec = creditCardSpec(() => app, () => repos);
  const { create: createCard, accountPath, patch, detailsOf } = spec;
  const addTransaction = (orgId: number | null, id: number, amount: string, description: string) =>
    send(app, 'post', `${base(orgId)}/accounts/${id}/transactions.json`, ALICE, { date: '2026-01-02', amount, description });

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    const prefix = base(orgId);

    describe('create', () => {
      it('creates a card without a credit_card object, with a default details row', async () => {
        const created = await createCard(orgId);

        expect(created).toMatchObject({ type: 'credit_card', opening_balance: '0.00', balance: '0.00', credit_card: DEFAULT_CARD });
        expect(detailsOf(created.id)).toMatchObject({
          closingDay: null,
          dueDay: null,
          billsFrom: null,
          showInCalendar: true,
          payingAccountId: null,
        });
      });

      it('creates a card with a full credit_card object and a paying account', async () => {
        const paying = await createAccount(app, ALICE, orgId, { name: `Payer ${String(orgId)}` });

        const created = await createCard(orgId, { credit_card: { ...FULL_CARD, paying_account_id: paying.id } });

        expect(created.credit_card).toEqual({ ...FULL_CARD, paying_account: { id: paying.id, name: paying.name } });
        expect(detailsOf(created.id)).toMatchObject({ closingDay: 25, dueDay: 5, payingAccountId: paying.id });
      });

      it('defaults bills_from to today when the schedule is enabled without one', async () => {
        const created = await createCard(orgId, { credit_card: { closing_day: 31, due_day: 29 } });

        expect(created.credit_card).toMatchObject({ closing_day: 31, due_day: 29, bills_from: todayUtc(new Date()) });
      });
    });

    describe('responses', () => {
      it('carries only the credit_card object on list rows, detail, PATCH, archive and unarchive', async () => {
        const created = await createCard(orgId, { credit_card: FULL_CARD });
        const responses = [
          await send(app, 'get', accountPath(orgId, created.id), ALICE).expect(200),
          await patch(orgId, created.id, { notes: 'n' }).expect(200),
          await send(app, 'post', `${prefix}/accounts/${created.id}/archive.json`, ALICE).expect(200),
          await send(app, 'post', `${prefix}/accounts/${created.id}/unarchive.json`, ALICE).expect(200),
        ];
        const list = await send(app, 'get', `${prefix}/accounts.json?type=credit_card`, ALICE).expect(200);
        const row = list.body.find((candidate: { id: number }) => candidate.id === created.id);
        const bodies = [created, row, ...responses.map((response) => response.body)];

        bodies.forEach((body) => {
          expect(body.credit_card).toEqual(FULL_CARD_RESPONSE);
          ['debt', 'investment', 'provider_expense'].forEach((key) => expect(body).not.toHaveProperty(key));
        });
        expect(ownerKeysIn(bodies)).toEqual([]);
      });

      it('never carries a credit_card object on other account types', async () => {
        const regular = await createAccount(app, ALICE, orgId);
        const debt = await createAccount(app, ALICE, orgId, { type: 'debt' });

        [regular, debt].forEach((body) => expect(body).not.toHaveProperty('credit_card'));
      });
    });

    describe('PATCH', () => {
      it('merges the credit_card object partially', async () => {
        const created = await createCard(orgId, { credit_card: FULL_CARD });

        const merged = await patch(orgId, created.id, { credit_card: { due_day: 12 } }).expect(200);

        expect(merged.body.credit_card).toEqual({ ...FULL_CARD_RESPONSE, due_day: 12 });
      });

      it('clears and re-enables the schedule as a pair, keeping bills_from', async () => {
        const created = await createCard(orgId, { credit_card: FULL_CARD });

        await patch(orgId, created.id, { credit_card: { closing_day: null } }).expect(400);
        await patch(orgId, created.id, { credit_card: { due_day: null } }).expect(400);
        const cleared = await patch(orgId, created.id, { credit_card: { closing_day: null, due_day: null } }).expect(200);
        expect(cleared.body.credit_card).toMatchObject({ closing_day: null, due_day: null, bills_from: '2026-01-01' });

        await patch(orgId, created.id, { credit_card: { due_day: 3 } }).expect(400);
        const enabled = await patch(orgId, created.id, { credit_card: { closing_day: 20, due_day: 3 } }).expect(200);
        expect(enabled.body.credit_card).toMatchObject({ closing_day: 20, due_day: 3, bills_from: '2026-01-01' });
      });

      itRejectsATypeChange(spec, orgId);

      itLocksTheCurrencyAfterTransactions(spec, orgId, { noun: 'the card', fields: { opening_date: '2026-01-01' } });
    });

    describe('ledger', () => {
      it('records charges as negative and payments and refunds as positive, allowing a positive balance', async () => {
        const created = await createCard(orgId, { opening_date: '2026-01-01' });
        const balance = async (): Promise<string> =>
          (await send(app, 'get', accountPath(orgId, created.id), ALICE).expect(200)).body.balance;

        await addTransaction(orgId, created.id, '-100.00', 'Purchase').expect(201);
        expect(await balance()).toBe('-100.00');
        await addTransaction(orgId, created.id, '100.00', 'Payment').expect(201);
        await addTransaction(orgId, created.id, '25.50', 'Refund').expect(201);
        expect(await balance()).toBe('25.50');
      });
    });

    describe('manual transfers', () => {
      it('does not accept a card as destination or source', async () => {
        const card = await createCard(orgId, { opening_date: '2026-01-01' });
        const regular = await createAccount(app, ALICE, orgId, { opening_date: '2026-01-01' });
        const body = (destination: number) => ({ destination_account_id: destination, date: '2026-01-02', amount: '10.00' });
        const before = repos.transactions.rows.length;

        const toCard = await send(app, 'post', `${prefix}/accounts/${regular.id}/transfers.json`, ALICE, body(card.id)).expect(422);
        expect(toCard.body.error.code).toBe('ACCOUNT_NOT_FOUND');
        await send(app, 'post', `${prefix}/accounts/${card.id}/transfers.json`, ALICE, body(regular.id)).expect(404);
        expect(repos.transactions.rows.length).toBe(before);
      });
    });

    describeArchivedAccount(spec, orgId, {
      title: 'archived card',
      itTitle: 'accepts only a rename; any credit_card field answers 409, even one breaking the paired rule',
      fullFields: { credit_card: FULL_CARD },
      expected: FULL_CARD_RESPONSE,
      lockedBodies: [
        { credit_card: { due_day: 10 } },
        { credit_card: { closing_day: null } },
        { credit_card: {} },
        { opening_balance: '5.00' },
      ],
      // A malformed body is rejected by the validation pipe before reaching the service.
      malformedBodies: [{ credit_card: { due_day: 99 } }],
      assertKept: (id) => expect(detailsOf(id)?.dueDay).toBe(5),
    });

    describeDelete(spec, orgId, { noun: 'a card', fullFields: { credit_card: FULL_CARD } });

    describeNameUniquenessAcrossTypes(spec, orgId, { seed: 'Visa', others: [['regular', {}], ['debt', { type: 'debt' }]], unarchive: true });

    describeList(spec, orgId, { plural: 'cards', queryTypes: ['debt', 'investment'], balanceCalls: () => AccountBalancesQuery.groupedCalls });
  });

  describeUniform404({
    type: 'credit_card',
    label: 'credit card',
    routes: CARD_ROUTES,
    getApp: () => app,
    getRepos: () => repos,
    create: createCard,
    assertUnchanged: (id) => {
      expect(detailsOf(id)?.showInCalendar).toBe(true);
      expect(repos.transactions.rows.some((row) => row.accountId === id)).toBe(false);
    },
  });

  describeCaching({ type: 'credit_card', getApp: () => app, create: createCard, patchBody: { credit_card: { show_in_calendar: false } } });
});
