import { NotFoundException } from '@nestjs/common';
import { ErrorCodes } from '../../../../src/core/http/error-codes.js';
import { buildTransferLink, responseOf, type TransferLinkSetup } from '../../../support/bank/transfer-links/build-transfer-link.js';

// `TransferLinkWriter.unlink`. `link` lives in `transfer-link.writer.spec.ts`.

describe('TransferLinkWriter.unlink', () => {
  const linked = async () => {
    const s = await buildTransferLink();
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

  const cases: Array<[string, (s: TransferLinkSetup & { transferId: number }) => unknown, (s: TransferLinkSetup) => Promise<unknown>, Record<string, unknown>]> = [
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
    ['unlinked meanwhile', ErrorCodes.TRANSACTION_NOT_LINKED, (s: TransferLinkSetup) => {
      s.stored(s.out.id).transferId = null;
      s.stored(s.into.id).transferId = null;
      s.repos.transfers.rows.length = 0;
    }],
    ['relinked meanwhile', ErrorCodes.CONCURRENT_UPDATE, (s: TransferLinkSetup) => {
      s.stored(s.out.id).transferId = 88;
    }],
    ['the counterpart unlinked meanwhile', ErrorCodes.CONCURRENT_UPDATE, (s: TransferLinkSetup) => {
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
