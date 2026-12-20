import { accountNotFoundInBody, currencyMismatch, transferSameAccount } from '../../../src/bank/body-reference-errors.js';
import { Account } from '../../../src/bank/entities/account.entity.js';
import { TransferDestinationResolver } from '../../../src/bank/transfers/transfer-destination.resolver.js';
import { buildAccount, ORGANIZATION, PERSONAL } from '../../support/bank/account.js';
import { matches } from '../../support/bank/in-memory/in-memory-where.js';

describe('transferSameAccount', () => {
  it('answers 422 TRANSFER_SAME_ACCOUNT', () => {
    expect(transferSameAccount().getStatus()).toBe(422);
    expect(transferSameAccount().getResponse()).toEqual({
      code: 'TRANSFER_SAME_ACCOUNT',
      message: 'transfer to the same account',
    });
  });
});

describe('TransferDestinationResolver', () => {
  const setup = (accounts: Account[]) => {
    const find = async (where: Record<string, unknown>) => accounts.find((row) => matches(row, where)) ?? null;
    const findOneBy = jest.fn(find);
    const managerFind = jest.fn(async ({ where }: { where: Record<string, unknown> }) => find(where));
    const manager = { getRepository: jest.fn(() => ({ findOne: managerFind })) };
    const resolver = new TransferDestinationResolver({ findOneBy } as never);

    return { resolver, findOneBy, manager, managerFind };
  };

  it.each(['regular', 'debt', 'investment'])('resolves a %s account of the owner', async (type) => {
    const { resolver } = setup([buildAccount({ id: 5, type })]);

    await expect(resolver.resolve(PERSONAL, 5, 'BRL')).resolves.toMatchObject({ id: 5 });
  });

  it.each([
    ['a missing account', {}, 6],
    ['an account of another user', { userId: 8 }, 5],
    ['an account of an organization', { userId: null, organizationId: 3 }, 5],
    ['a provider_expense account', { type: 'provider_expense' }, 5],
    ['an archived account', { archivedAt: new Date() }, 5],
  ])('answers the generic 422 for %s', async (_label, fields, id) => {
    const { resolver } = setup([buildAccount({ id: 5, ...fields })]);

    await expect(resolver.resolve(PERSONAL, id, 'BRL')).rejects.toEqual(accountNotFoundInBody());
  });

  it('never resolves a personal account in an organization context', async () => {
    const { resolver } = setup([buildAccount({ id: 5 })]);

    await expect(resolver.resolve(ORGANIZATION, 5, 'BRL')).rejects.toEqual(accountNotFoundInBody());
  });

  it('answers 422 currency mismatch for another currency', async () => {
    const { resolver } = setup([buildAccount({ id: 5, currency: 'USD' })]);

    await expect(resolver.resolve(PERSONAL, 5, 'BRL')).rejects.toEqual(currencyMismatch());
  });

  it('reads through the given transactional manager, share-locking the row', async () => {
    const { resolver, findOneBy, manager, managerFind } = setup([buildAccount({ id: 5 })]);

    await resolver.resolve(PERSONAL, 5, 'BRL', manager as never);

    expect(manager.getRepository).toHaveBeenCalledWith(Account);
    expect(managerFind).toHaveBeenCalledWith({
      where: expect.objectContaining({ userId: 7, id: 5 }),
      lock: { mode: 'pessimistic_read' },
    });
    expect(findOneBy).not.toHaveBeenCalled();
  });
});
