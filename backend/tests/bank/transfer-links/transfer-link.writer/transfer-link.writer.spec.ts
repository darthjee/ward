import { transactionNotFoundInBody } from '../../../../src/bank/body-reference-errors.js';
import type { Transaction } from '../../../../src/bank/entities/transaction.entity.js';
import { ErrorCodes } from '../../../../src/core/http/error-codes.js';
import { ownerNotFound } from '../../../../src/core/validation/parse-id.js';
import { mysqlError } from '../../../support/bank/in-memory/in-memory-where.js';
import { buildTransferLink, responseOf, type TransferLinkSetup } from '../../../support/bank/transfer-links/build-transfer-link.js';

// `TransferLinkWriter.link`: the happy path and the rejections. `unlink` lives in
// `transfer-link.writer.unlink.spec.ts`.

describe('TransferLinkWriter.link', () => {
  describe('happy path', () => {
    it('inserts a transfer row and sets transfer_id on both rows only', async () => {
      const s = await buildTransferLink();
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
      const s = await buildTransferLink();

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
      const s = await buildTransferLink();

      await s.link(s[accountKey].id, s[selfKey].id, s[otherKey].id);

      expect(s.locks).toEqual([...accounts, `Transaction:${s.out.id}`, `Transaction:${s.into.id}`]);
    });

    it.each([
      ['a cleared path row', 'checking', true],
      ['an open-ticked path row', 'checking', false],
      ['a cleared counterpart', 'savings', true],
      ['an open-ticked counterpart', 'savings', false],
    ] as const)('allows %s and keeps its tick', async (_label, accountKey, finished) => {
      const s = await buildTransferLink();
      const row = accountKey === 'checking' ? s.out : s.into;
      const statement = await s.seedStatement(s[accountKey].id, '2026-01-31', 0n, finished);
      s.stored(row.id).reconciliationId = statement.id;

      const result = await s.link();

      expect(s.stored(row.id)).toMatchObject({ reconciliationId: statement.id, transferId: result.transfer.id });
      const side = accountKey === 'checking' ? result.transfer.source : result.transfer.destination;
      expect(side.reconciliation).toMatchObject({ id: statement.id, status: finished ? 'finished' : 'open' });
    });

    it('creates a new transfer row on link, unlink, link', async () => {
      const s = await buildTransferLink();
      const first = await s.link();

      await s.writer.unlink(s.owner, s.checking.id, s.out.id);
      const second = await s.link();

      expect(second.transfer.id).not.toBe(first.transfer.id);
      expect(s.repos.transfers.rows.map((row) => row.id)).toEqual([second.transfer.id]);
    });
  });

  describe('rejections (nothing written)', () => {
    const cases: Array<[string, (s: TransferLinkSetup) => Promise<unknown> | unknown, (s: TransferLinkSetup) => Promise<unknown>, Record<string, unknown>]> = [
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
      const s = await buildTransferLink();
      await arrange(s);
      const before = s.snapshot();

      expect(await responseOf(act(s))).toMatchObject(expected);
      expect(s.snapshot()).toEqual(before);
    });

    it('answers the identical 422 body for every counterpart miss', async () => {
      const s = await buildTransferLink();
      s.account(s.savings.id).userId = 8;

      await expect(s.link()).rejects.toEqual(transactionNotFoundInBody());
      await expect(s.link(s.checking.id, s.out.id, 99)).rejects.toEqual(transactionNotFoundInBody());
    });

    it('rejects another owner\'s counterpart before the write transaction, locking nothing', async () => {
      const s = await buildTransferLink();
      s.account(s.savings.id).userId = 8;
      const transaction = jest.spyOn(s.writer['transactionRepository'].manager, 'transaction');

      await expect(s.link()).rejects.toEqual(transactionNotFoundInBody());
      expect(s.locks).toEqual([]);
      expect(transaction).not.toHaveBeenCalled();
    });

    it('re-checks the counterpart owner under the lock', async () => {
      const s = await buildTransferLink();
      const lockAccounts = s.writer['resolver'].lockAccounts.bind(s.writer['resolver']);
      jest.spyOn(s.writer['resolver'], 'lockAccounts').mockImplementation(async (...args) => {
        s.account(s.savings.id).userId = 8;
        return lockAccounts(...args);
      });

      await expect(s.link()).rejects.toEqual(transactionNotFoundInBody());
      expect(s.repos.transfers.rows).toHaveLength(0);
    });

    it('answers 404 when the path row is gone under the lock', async () => {
      const s = await buildTransferLink();
      const lock = s.query.lockTransactions.bind(s.query);
      s.query.lockTransactions = async (tx, accountId, ids) => {
        s.repos.transactions.rows.splice(s.repos.transactions.rows.indexOf(s.stored(s.out.id)), 1);
        s.query.lockTransactions = lock;
        return lock(tx, accountId, ids);
      };

      await expect(s.link()).rejects.toEqual(ownerNotFound());
    });

    it('answers 422 when the counterpart is gone under the lock', async () => {
      const s = await buildTransferLink();
      const lock = s.query.lockTransactions.bind(s.query);
      s.query.lockTransactions = async (tx, accountId, ids) => {
        if (ids.includes(s.into.id)) s.repos.transactions.rows.splice(s.repos.transactions.rows.indexOf(s.stored(s.into.id)), 1);
        return lock(tx, accountId, ids);
      };

      await expect(s.link()).rejects.toEqual(transactionNotFoundInBody());
      expect(s.repos.transfers.rows).toHaveLength(0);
    });

    it('maps a deadlock to CONCURRENT_UPDATE', async () => {
      const s = await buildTransferLink();
      s.query.lockTransactions = async () => {
        throw mysqlError('ER_LOCK_DEADLOCK');
      };

      expect(await responseOf(s.link())).toMatchObject({ status: 409, code: ErrorCodes.CONCURRENT_UPDATE });
    });
  });
});
