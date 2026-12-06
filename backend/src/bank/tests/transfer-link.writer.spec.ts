import { HttpException, NotFoundException } from '@nestjs/common';
import { ErrorCodes } from '../../core/http/error-codes.js';
import { ownerNotFound } from '../../core/validation/parse-id.js';
import { transactionNotFoundInBody } from '../body-reference-errors.js';
import { CounterpartTransactionResolver } from '../counterpart-transaction.resolver.js';
import type { Account } from '../entities/account.entity.js';
import { BillPayment } from '../entities/bill-payment.entity.js';
import { Transaction } from '../entities/transaction.entity.js';
import { TransferLinkWriter } from '../transfer-link.writer.js';
import { buildReconciliationServices } from './support/build-reconciliation-services.js';
import { PaymentGeneratedQuery } from './support/in-memory-payment-generated.query.js';
import { TransferCounterpartQuery } from './support/in-memory-transfer-counterpart.query.js';
import { mysqlError } from './support/in-memory-where.js';

/**
 * Seeds "Checking" (id 1, row −5.00) and "Savings" (id 2, row +5.00), both unlinked, and builds
 * the writer over the in-memory repositories. `locks` records every locked read as
 * `<Entity>:<id>:<mode>` (`Transaction:<id>` for the row lock), in the order it was taken.
 */
async function setup() {
  const context = buildReconciliationServices();
  const { repos, query } = context;
  const checking = await context.seedAccount({ name: 'Checking' });
  const savings = await context.seedAccount({ name: 'Savings' });
  const out = await context.seedTransaction(checking.id, '2026-01-10', -500n);
  const into = await context.seedTransaction(savings.id, '2026-01-11', 500n);
  const locks: string[] = [];
  const manager = {
    ...context.manager,
    getRepository: (entity: { name: string }): Record<string, unknown> => {
      const repo = context.manager.getRepository(entity) as Record<string, (options: never) => unknown>;

      return {
        ...repo,
        manager,
        findOne: (options: { where: { id?: unknown }; lock?: { mode: string } }) => {
          if (options.lock) locks.push(`${entity.name}:${String(options.where.id)}:${options.lock.mode}`);
          return repo.findOne(options as never);
        },
      };
    },
    transaction: async <R>(work: (m: unknown) => Promise<R>): Promise<R> => work(manager),
  };
  const lockTransactions = query.lockTransactions.bind(query);
  query.lockTransactions = async (tx, accountId, ids) => {
    locks.push(...ids.map((id) => `Transaction:${id}`));
    return lockTransactions(tx, accountId, ids);
  };
  const transactionRepository = manager.getRepository(Transaction);
  const writer = new TransferLinkWriter(
    transactionRepository as never,
    new CounterpartTransactionResolver(transactionRepository as never),
    new PaymentGeneratedQuery(repos.billPayments, repos.accounts) as never,
    query as never,
    new TransferCounterpartQuery(repos.transactions, repos.accounts, repos.reconciliations) as never,
  );
  const stored = (id: number): Transaction => repos.transactions.rows.find((row) => row.id === id) as Transaction;
  const account = (id: number): Account => repos.accounts.rows.find((row) => row.id === id) as Account;
  const snapshot = () => ({
    transfers: repos.transfers.rows.map((row) => ({ ...row })),
    transactions: repos.transactions.rows.map((row) => ({ ...row })),
  });
  const generate = (sourceAccountId: number, transactionId: number): void => {
    repos.billPayments.rows.push(Object.assign(new BillPayment(), {
      id: repos.billPayments.rows.length + 1, sourceAccountId, paymentTransactionId: transactionId,
    }));
  };
  const link = (accountId = checking.id, transactionId = out.id, counterpartId = into.id) =>
    writer.link(context.owner, accountId, transactionId, counterpartId);

  return { ...context, checking, savings, out, into, locks, writer, stored, account, snapshot, generate, link };
}

type Setup = Awaited<ReturnType<typeof setup>>;

async function responseOf(promise: Promise<unknown>): Promise<Record<string, unknown>> {
  const error = await promise.catch((caught: unknown) => caught);

  expect(error).toBeInstanceOf(HttpException);
  return { status: (error as HttpException).getStatus(), ...(error as HttpException).getResponse() as object };
}

describe('TransferLinkWriter.link', () => {
  describe('happy path', () => {
    it('inserts a transfer row and sets transfer_id on both rows only', async () => {
      const s = await setup();
      const before = s.snapshot();

      const result = await s.link();

      expect(s.repos.transfers.rows).toHaveLength(1);
      const transferId = s.repos.transfers.rows[0].id;
      expect(result.transfer.id).toBe(transferId);
      for (const id of [s.out.id, s.into.id]) {
        const original = before.transactions.find((row) => row.id === id) as Transaction;

        expect(s.stored(id)).toEqual({ ...original, transferId, updatedAt: expect.any(Date) });
      }
    });

    it.each([
      ['the negative row', 'checking', 'out', 'into'],
      ['the positive row', 'savings', 'into', 'out'],
    ] as const)('names the negative row the source when linking from %s', async (_label, accountKey, selfKey, otherKey) => {
      const s = await setup();

      const result = await s.link(s[accountKey].id, s[selfKey].id, s[otherKey].id);

      expect(result.transfer.source).toMatchObject({
        id: s.out.id,
        amount: '-5.00',
        payment_generated: false,
        transfer: { id: result.transfer.id, counterpart: { transaction_id: s.into.id, account_id: s.savings.id, account_name: 'Savings' } },
      });
      expect(result.transfer.destination).toMatchObject({
        id: s.into.id,
        amount: '5.00',
        transfer: { id: result.transfer.id, counterpart: { transaction_id: s.out.id, account_id: s.checking.id } },
      });
    });

    it.each([
      ['path account first', 'checking', 'out', 'into', ['Account:1:pessimistic_write', 'Account:2:pessimistic_read']],
      ['counterpart account first', 'savings', 'into', 'out', ['Account:1:pessimistic_read', 'Account:2:pessimistic_write']],
    ] as const)('locks accounts ascending, then the rows ascending (%s)', async (_label, accountKey, selfKey, otherKey, accounts) => {
      const s = await setup();

      await s.link(s[accountKey].id, s[selfKey].id, s[otherKey].id);

      expect(s.locks).toEqual([...accounts, `Transaction:${s.out.id}`, `Transaction:${s.into.id}`]);
    });

    it.each([
      ['a cleared path row', 'checking', true],
      ['an open-ticked path row', 'checking', false],
      ['a cleared counterpart', 'savings', true],
      ['an open-ticked counterpart', 'savings', false],
    ] as const)('allows %s and keeps its tick', async (_label, accountKey, finished) => {
      const s = await setup();
      const row = accountKey === 'checking' ? s.out : s.into;
      const statement = await s.seedStatement(s[accountKey].id, '2026-01-31', 0n, finished);
      s.stored(row.id).reconciliationId = statement.id;

      const result = await s.link();

      expect(s.stored(row.id)).toMatchObject({ reconciliationId: statement.id, transferId: result.transfer.id });
      const side = accountKey === 'checking' ? result.transfer.source : result.transfer.destination;
      expect(side.reconciliation).toMatchObject({ id: statement.id, status: finished ? 'finished' : 'open' });
    });

    it('creates a new transfer row on link, unlink, link', async () => {
      const s = await setup();
      const first = await s.link();

      await s.writer.unlink(s.owner, s.checking.id, s.out.id);
      const second = await s.link();

      expect(second.transfer.id).not.toBe(first.transfer.id);
      expect(s.repos.transfers.rows.map((row) => row.id)).toEqual([second.transfer.id]);
    });
  });

  describe('rejections (nothing written)', () => {
    const cases: Array<[string, (s: Setup) => Promise<unknown> | unknown, (s: Setup) => Promise<unknown>, Record<string, unknown>]> = [
      ['path account missing', () => undefined, (s) => s.link(99), { status: 404 }],
      ['path account of another owner', (s) => { s.account(s.checking.id).userId = 8; }, (s) => s.link(), { status: 404 }],
      ['path account is provider_expense', (s) => { s.account(s.checking.id).type = 'provider_expense'; }, (s) => s.link(), { status: 404 }],
      ['path row missing', () => undefined, (s) => s.link(s.checking.id, 99), { status: 404 }],
      ['path row on another account', () => undefined, (s) => s.link(s.checking.id, s.into.id, s.out.id), { status: 404 }],
      ['path 404 before a missing counterpart', () => undefined, (s) => s.link(99, s.out.id, 99), { status: 404 }],
      ['counterpart missing', () => undefined, (s) => s.link(s.checking.id, s.out.id, 99), { code: ErrorCodes.TRANSACTION_NOT_FOUND }],
      ['counterpart of another owner', (s) => { s.account(s.savings.id).userId = 8; }, (s) => s.link(), { code: ErrorCodes.TRANSACTION_NOT_FOUND }],
      ['counterpart on archived account', (s) => { s.account(s.savings.id).archivedAt = new Date(); }, (s) => s.link(), { code: ErrorCodes.TRANSACTION_NOT_FOUND }],
      ['counterpart on provider_expense', (s) => { s.account(s.savings.id).type = 'provider_expense'; }, (s) => s.link(), { code: ErrorCodes.TRANSACTION_NOT_FOUND }],
      ['the path row itself', () => undefined, (s) => s.link(s.checking.id, s.out.id, s.out.id), { code: ErrorCodes.TRANSFER_SAME_ACCOUNT }],
      [
        'counterpart on the path account',
        (s) => s.seedTransaction(s.checking.id, '2026-01-12', 500n),
        (s) => s.link(s.checking.id, s.out.id, (s.repos.transactions.rows.at(-1) as Transaction).id),
        { code: ErrorCodes.TRANSFER_SAME_ACCOUNT },
      ],
      ['currency mismatch', (s) => { s.account(s.savings.id).currency = 'USD'; }, (s) => s.link(), { code: ErrorCodes.CURRENCY_MISMATCH }],
      ['amounts not mirrored', (s) => { s.stored(s.into.id).amount = 501n; }, (s) => s.link(), { code: ErrorCodes.TRANSFER_AMOUNT_MISMATCH }],
      ['same-sign amounts', (s) => { s.stored(s.into.id).amount = -500n; }, (s) => s.link(), { code: ErrorCodes.TRANSFER_AMOUNT_MISMATCH }],
      ['path account archived', (s) => { s.account(s.checking.id).archivedAt = new Date(); }, (s) => s.link(), { code: ErrorCodes.ACCOUNT_ARCHIVED }],
      [
        'path row payment-generated',
        (s) => s.generate(s.checking.id, s.out.id),
        (s) => s.link(),
        { code: ErrorCodes.TRANSACTION_NOT_LINKABLE, reason: 'payment_generated', side: 'self' },
      ],
      [
        'counterpart payment-generated',
        (s) => s.generate(s.savings.id, s.into.id),
        (s) => s.link(),
        { code: ErrorCodes.TRANSACTION_NOT_LINKABLE, reason: 'payment_generated', side: 'counterpart' },
      ],
      [
        'path row already linked',
        (s) => { s.stored(s.out.id).transferId = 77; },
        (s) => s.link(),
        { code: ErrorCodes.TRANSACTION_NOT_LINKABLE, reason: 'already_linked', side: 'self' },
      ],
      [
        'counterpart already linked',
        (s) => { s.stored(s.into.id).transferId = 77; },
        (s) => s.link(),
        { code: ErrorCodes.TRANSACTION_NOT_LINKABLE, reason: 'already_linked', side: 'counterpart' },
      ],
      [
        'a linked bill payment (payment_generated wins)',
        (s) => { s.generate(s.savings.id, s.into.id); s.stored(s.out.id).transferId = 77; s.stored(s.into.id).transferId = 77; },
        (s) => s.link(),
        { code: ErrorCodes.TRANSACTION_NOT_LINKABLE, reason: 'payment_generated', side: 'counterpart' },
      ],
    ];

    it.each(cases)('refuses %s', async (_label, arrange, act, expected) => {
      const s = await setup();
      await arrange(s);
      const before = s.snapshot();

      expect(await responseOf(act(s))).toMatchObject(expected);
      expect(s.snapshot()).toEqual(before);
    });

    it('answers the identical 422 body for every counterpart miss', async () => {
      const s = await setup();
      s.account(s.savings.id).userId = 8;

      await expect(s.link()).rejects.toEqual(transactionNotFoundInBody());
      await expect(s.link(s.checking.id, s.out.id, 99)).rejects.toEqual(transactionNotFoundInBody());
    });

    it('rejects another owner\'s counterpart before the write transaction, locking nothing', async () => {
      const s = await setup();
      s.account(s.savings.id).userId = 8;
      const transaction = jest.spyOn(s.writer['transactionRepository'].manager, 'transaction');

      await expect(s.link()).rejects.toEqual(transactionNotFoundInBody());
      expect(s.locks).toEqual([]);
      expect(transaction).not.toHaveBeenCalled();
    });

    it('re-checks the counterpart owner under the lock', async () => {
      const s = await setup();
      const lockAccounts = s.writer['resolver'].lockAccounts.bind(s.writer['resolver']);
      jest.spyOn(s.writer['resolver'], 'lockAccounts').mockImplementation(async (...args) => {
        s.account(s.savings.id).userId = 8;
        return lockAccounts(...args);
      });

      await expect(s.link()).rejects.toEqual(transactionNotFoundInBody());
      expect(s.repos.transfers.rows).toHaveLength(0);
    });

    it('answers 404 when the path row is gone under the lock', async () => {
      const s = await setup();
      const lock = s.query.lockTransactions.bind(s.query);
      s.query.lockTransactions = async (tx, accountId, ids) => {
        s.repos.transactions.rows.splice(s.repos.transactions.rows.indexOf(s.stored(s.out.id)), 1);
        s.query.lockTransactions = lock;
        return lock(tx, accountId, ids);
      };

      await expect(s.link()).rejects.toEqual(ownerNotFound());
    });

    it('answers 422 when the counterpart is gone under the lock', async () => {
      const s = await setup();
      const lock = s.query.lockTransactions.bind(s.query);
      s.query.lockTransactions = async (tx, accountId, ids) => {
        if (ids.includes(s.into.id)) s.repos.transactions.rows.splice(s.repos.transactions.rows.indexOf(s.stored(s.into.id)), 1);
        return lock(tx, accountId, ids);
      };

      await expect(s.link()).rejects.toEqual(transactionNotFoundInBody());
      expect(s.repos.transfers.rows).toHaveLength(0);
    });

    it('maps a deadlock to CONCURRENT_UPDATE', async () => {
      const s = await setup();
      s.query.lockTransactions = async () => {
        throw mysqlError('ER_LOCK_DEADLOCK');
      };

      expect(await responseOf(s.link())).toMatchObject({ status: 409, code: ErrorCodes.CONCURRENT_UPDATE });
    });
  });
});

describe('TransferLinkWriter.unlink', () => {
  const linked = async () => {
    const s = await setup();
    const { transfer } = await s.link();
    s.locks.length = 0;

    return { ...s, transferId: transfer.id };
  };

  it.each([
    ['source', 'checking', 'out'],
    ['destination', 'savings', 'into'],
  ] as const)('nulls both rows and deletes the transfer row from the %s side', async (_label, accountKey, rowKey) => {
    const s = await linked();

    await s.writer.unlink(s.owner, s[accountKey].id, s[rowKey].id);

    expect(s.stored(s.out.id).transferId).toBeNull();
    expect(s.stored(s.into.id).transferId).toBeNull();
    expect(s.stored(s.out.id).amount).toBe(-500n);
    expect(s.repos.transfers.rows).toHaveLength(0);
  });

  it('locks accounts ascending, then the transfer row, then the rows ascending', async () => {
    const s = await linked();

    await s.writer.unlink(s.owner, s.savings.id, s.into.id);

    expect(s.locks).toEqual([
      'Account:1:pessimistic_write',
      'Account:2:pessimistic_write',
      `Transfer:${s.transferId}:pessimistic_write`,
      `Transaction:${s.out.id}`,
      `Transaction:${s.into.id}`,
    ]);
  });

  it('keeps ticks on both sides and is allowed on archived accounts', async () => {
    const s = await linked();
    const cleared = await s.seedStatement(s.checking.id, '2026-01-31', 0n, true);
    const open = await s.seedStatement(s.savings.id, '2026-01-31', 0n, false);
    s.stored(s.out.id).reconciliationId = cleared.id;
    s.stored(s.into.id).reconciliationId = open.id;
    s.account(s.checking.id).archivedAt = new Date();
    s.account(s.savings.id).archivedAt = new Date();

    await s.writer.unlink(s.owner, s.checking.id, s.out.id);

    expect(s.stored(s.out.id)).toMatchObject({ transferId: null, reconciliationId: cleared.id });
    expect(s.stored(s.into.id)).toMatchObject({ transferId: null, reconciliationId: open.id });
  });

  const cases: Array<[string, (s: Setup & { transferId: number }) => unknown, (s: Setup) => Promise<unknown>, Record<string, unknown>]> = [
    ['path account missing', () => undefined, (s) => s.writer.unlink(s.owner, 99, s.out.id), { status: 404 }],
    ['path account of another owner', (s) => { s.account(s.checking.id).userId = 8; }, (s) => s.writer.unlink(s.owner, s.checking.id, s.out.id), { status: 404 }],
    [
      'path account is provider_expense',
      (s) => { s.account(s.checking.id).type = 'provider_expense'; },
      (s) => s.writer.unlink(s.owner, s.checking.id, s.out.id),
      { status: 404 },
    ],
    ['path row missing', () => undefined, (s) => s.writer.unlink(s.owner, s.checking.id, 99), { status: 404 }],
    [
      'a bill-payment row',
      (s) => s.generate(s.checking.id, s.out.id),
      (s) => s.writer.unlink(s.owner, s.checking.id, s.out.id),
      { status: 409, code: ErrorCodes.TRANSACTION_NOT_LINKABLE, reason: 'payment_generated', side: 'self' },
    ],
    [
      'an unlinked row',
      (s) => s.writer.unlink(s.owner, s.checking.id, s.out.id),
      (s) => s.writer.unlink(s.owner, s.checking.id, s.out.id),
      { status: 409, code: ErrorCodes.TRANSACTION_NOT_LINKED },
    ],
    [
      'an orphan leg',
      (s) => { s.stored(s.into.id).transferId = null; },
      (s) => s.writer.unlink(s.owner, s.checking.id, s.out.id),
      { status: 404 },
    ],
  ];

  it.each(cases)('refuses %s', async (_label, arrange, act, expected) => {
    const s = await linked();
    await arrange(s);
    const before = s.snapshot();

    expect(await responseOf(act(s))).toMatchObject(expected);
    expect(s.snapshot()).toEqual(before);
  });

  it.each([
    ['unlinked meanwhile', ErrorCodes.TRANSACTION_NOT_LINKED, (s: Setup) => {
      s.stored(s.out.id).transferId = null;
      s.stored(s.into.id).transferId = null;
      s.repos.transfers.rows.length = 0;
    }],
    ['relinked meanwhile', ErrorCodes.CONCURRENT_UPDATE, (s: Setup) => {
      s.stored(s.out.id).transferId = 88;
    }],
    ['the counterpart unlinked meanwhile', ErrorCodes.CONCURRENT_UPDATE, (s: Setup) => {
      s.stored(s.into.id).transferId = null;
    }],
  ])('re-checks under the locks: %s', async (_label, code, race) => {
    const s = await linked();
    let raced = false;
    const lock = s.query.lockTransactions.bind(s.query);
    s.query.lockTransactions = async (tx, accountId, ids) => {
      if (!raced) {
        raced = true;
        race(s);
      }
      return lock(tx, accountId, ids);
    };

    expect(await responseOf(s.writer.unlink(s.owner, s.checking.id, s.out.id))).toMatchObject({ status: 409, code });
  });

  it('re-checks payment-generated under the locks (fails closed, nothing written)', async () => {
    const s = await linked();
    const lock = s.query.lockTransactions.bind(s.query);
    s.query.lockTransactions = async (tx, accountId, ids) => {
      if (s.repos.billPayments.rows.length === 0) s.generate(s.checking.id, s.out.id);
      return lock(tx, accountId, ids);
    };
    const before = s.snapshot();

    expect(await responseOf(s.writer.unlink(s.owner, s.checking.id, s.out.id))).toMatchObject({
      status: 409, code: ErrorCodes.TRANSACTION_NOT_LINKABLE, reason: 'payment_generated', side: 'self',
    });
    expect(s.snapshot()).toEqual(before);
  });

  it('answers 404 when both rows were deleted meanwhile', async () => {
    const s = await linked();
    const lock = s.query.lockTransactions.bind(s.query);
    s.query.lockTransactions = async (tx, accountId, ids) => {
      s.repos.transactions.rows.length = 0;
      return lock(tx, accountId, ids);
    };

    await expect(s.writer.unlink(s.owner, s.checking.id, s.out.id)).rejects.toBeInstanceOf(NotFoundException);
  });
});
