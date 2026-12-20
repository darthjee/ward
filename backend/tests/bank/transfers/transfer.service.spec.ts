import type { Account } from '../../../src/bank/entities/account.entity.js';
import type { CreateTransferDto } from '../../../src/bank/transfers/dto/create-transfer.dto.js';
import { TransferDestinationResolver } from '../../../src/bank/transfers/transfer-destination.resolver.js';
import { TransferService } from '../../../src/bank/transfers/transfer.service.js';
import { ownerNotFound } from '../../../src/core/validation/parse-id.js';
import { buildAccount, PERSONAL } from '../../support/bank/account.js';
import { matches } from '../../support/bank/in-memory/in-memory-where.js';

const dto = (fields: Partial<CreateTransferDto> = {}): CreateTransferDto =>
  ({ destination_account_id: 2, amount: '10.00', date: '2026-01-10', ...fields });

function setup(accounts: Account[]) {
  const findOwned = jest.fn(async (_owner: unknown, id: number) => {
    const found = accounts.find((account) => account.id === id);
    if (!found) throw ownerNotFound();
    return found;
  });
  const findOneBy = async (where: Record<string, unknown>) => accounts.find((account) => matches(account, where)) ?? null;
  const create = jest.fn(async () => ({ transfer: { id: 1 } }));
  const link = jest.fn(async () => ({ transfer: { id: 2 } }));
  const unlink = jest.fn(async () => undefined);
  const service = new TransferService(
    { findOwned } as never, new TransferDestinationResolver({ findOneBy } as never), { create } as never, { link, unlink } as never,
  );

  return { service, create, link, unlink };
}

const source = (fields: Partial<Account> = {}) => buildAccount({ id: 1, ...fields });
const destination = (fields: Partial<Account> = {}) => buildAccount({ id: 2, ...fields });
const ARCHIVED = { archivedAt: new Date() };

describe('TransferService', () => {
  it.each(['regular', 'debt', 'investment'])('delegates a valid transfer from a %s account to the writer', async (type) => {
    const accounts = [source({ type }), destination()];
    const { service, create } = setup(accounts);

    await expect(service.create(PERSONAL, 1, dto())).resolves.toEqual({ transfer: { id: 1 } });
    expect(create).toHaveBeenCalledWith(PERSONAL, accounts[0], accounts[1], {
      destinationId: 2, amount: 1000n, date: '2026-01-10', description: null, notes: null,
    });
  });

  // Each row also breaks the later rules, so the first failing check wins.
  it.each([
    ['a missing source', [destination()], dto({ amount: '0' }), 404, 'Not Found'],
    ['a provider_expense source', [source({ type: 'provider_expense', ...ARCHIVED }), destination()], dto({ amount: '0' }), 404, 'Not Found'],
    ['a bad amount', [source(ARCHIVED)], dto({ amount: '0', destination_account_id: 1 }), 400, 'VALIDATION_FAILED'],
    ['the same account', [source(ARCHIVED)], dto({ destination_account_id: 1 }), 422, 'TRANSFER_SAME_ACCOUNT'],
    ['an unknown destination', [source(ARCHIVED)], dto(), 422, 'ACCOUNT_NOT_FOUND'],
    ['an archived destination', [source(), destination(ARCHIVED)], dto(), 422, 'ACCOUNT_NOT_FOUND'],
    ['a provider_expense destination', [source(), destination({ type: 'provider_expense' })], dto(), 422, 'ACCOUNT_NOT_FOUND'],
    ['another currency', [source(ARCHIVED), destination({ currency: 'USD' })], dto(), 422, 'CURRENCY_MISMATCH'],
    ['an archived source', [source(ARCHIVED), destination()], dto(), 409, 'ACCOUNT_ARCHIVED'],
  ])('answers %s', async (_label, accounts, body, status, text) => {
    const { service, create } = setup(accounts);
    const failure = await service.create(PERSONAL, 1, body).catch((error: unknown) => error as { getStatus(): number; getResponse(): unknown });

    expect((failure as { getStatus(): number }).getStatus()).toBe(status);
    expect(JSON.stringify((failure as { getResponse(): unknown }).getResponse())).toContain(text);
    expect(create).not.toHaveBeenCalled();
  });

  it('delegates a link to the link writer with the counterpart id', async () => {
    const { service, link } = setup([]);

    await expect(service.link(PERSONAL, 1, 5, { counterpart_transaction_id: 9 })).resolves.toEqual({ transfer: { id: 2 } });
    expect(link).toHaveBeenCalledWith(PERSONAL, 1, 5, 9);
  });

  it('delegates an unlink to the link writer', async () => {
    const { service, unlink } = setup([]);

    await expect(service.unlink(PERSONAL, 1, 5)).resolves.toBeUndefined();
    expect(unlink).toHaveBeenCalledWith(PERSONAL, 1, 5);
  });
});
