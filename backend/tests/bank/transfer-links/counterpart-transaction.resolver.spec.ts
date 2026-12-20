import { currencyMismatch, transactionNotFoundInBody, transferSameAccount } from '../../../src/bank/body-reference-errors.js';
import { Account } from '../../../src/bank/entities/account.entity.js';
import { CounterpartTransactionResolver } from '../../../src/bank/transfer-links/counterpart-transaction.resolver.js';
import type { OwnerContext } from '../../../src/core/owner/owner-context.js';
import { ownerNotFound } from '../../../src/core/validation/parse-id.js';
import { buildAccount, ORGANIZATION, PERSONAL } from '../../support/bank/account.js';
import { matches } from '../../support/bank/in-memory/in-memory-where.js';

const PATH = buildAccount({ id: 1 });

describe('CounterpartTransactionResolver', () => {
  const setup = (accounts: Account[] = [], transactions: Array<{ id: number; accountId: number }> = []) => {
    const findOneBy = jest.fn(async (where: Record<string, unknown>) => transactions.find((row) => matches(row, where)) ?? null);
    const calls: Array<{ id: unknown; mode: string }> = [];
    const findOne = jest.fn(async ({ where, lock }: { where: Record<string, unknown>; lock: { mode: string } }) => {
      calls.push({ id: where.id, mode: lock.mode });
      return accounts.find((row) => matches(row, where)) ?? null;
    });
    const manager = { getRepository: jest.fn(() => ({ findOne })) };
    const accountFindOneBy = jest.fn(async (where: Record<string, unknown>) => accounts.find((row) => matches(row, where)) ?? null);
    const repository = { findOneBy, manager: { getRepository: jest.fn(() => ({ findOneBy: accountFindOneBy })) } };
    const resolver = new CounterpartTransactionResolver(repository as never);

    return { resolver, manager: manager as never, calls, findOne };
  };

  describe('locate', () => {
    it('returns the counterpart id and account id', async () => {
      const { resolver } = setup([buildAccount({ id: 5 })], [{ id: 9, accountId: 5 }]);

      await expect(resolver.locate(PERSONAL, 9)).resolves.toEqual({ id: 9, accountId: 5 });
    });

    it('answers the uniform 422 for a missing transaction', async () => {
      const { resolver } = setup();

      await expect(resolver.locate(PERSONAL, 9)).rejects.toEqual(transactionNotFoundInBody());
    });

    it('answers the uniform 422 for another owner\'s transaction without taking any lock', async () => {
      const { resolver, findOne } = setup([buildAccount({ id: 5, userId: 8 })], [{ id: 9, accountId: 5 }]);

      await expect(resolver.locate(PERSONAL, 9)).rejects.toEqual(transactionNotFoundInBody());
      expect(findOne).not.toHaveBeenCalled();
    });

    it('answers the uniform 422 for a personal transaction in an organization context', async () => {
      const { resolver } = setup([buildAccount({ id: 5 })], [{ id: 9, accountId: 5 }]);

      await expect(resolver.locate(ORGANIZATION as OwnerContext, 9)).rejects.toEqual(transactionNotFoundInBody());
    });
  });

  describe('lockAccounts', () => {
    it.each([
      ['path first', 1, 5, [{ id: 1, mode: 'pessimistic_write' }, { id: 5, mode: 'pessimistic_read' }]],
      ['counterpart first', 5, 1, [{ id: 1, mode: 'pessimistic_read' }, { id: 5, mode: 'pessimistic_write' }]],
    ])('locks both accounts in ascending id order (%s)', async (_label, pathId, counterpartId, expected) => {
      const { resolver, manager, calls } = setup([buildAccount({ id: 1 }), buildAccount({ id: 5 })]);

      const locked = await resolver.lockAccounts(manager, PERSONAL, pathId, counterpartId);

      expect(calls).toEqual(expected);
      expect(locked.path.id).toBe(pathId);
      expect(locked.counterpart?.id).toBe(counterpartId);
    });

    it('locks a single account once when both ids are equal', async () => {
      const { resolver, manager, calls } = setup([PATH]);

      const locked = await resolver.lockAccounts(manager, PERSONAL, 1, 1);

      expect(calls).toEqual([{ id: 1, mode: 'pessimistic_write' }]);
      expect(locked.counterpart).toBe(locked.path);
    });

    it('returns a null counterpart for another owner\'s account', async () => {
      const { resolver, manager } = setup([PATH, buildAccount({ id: 5, userId: 8 })]);

      await expect(resolver.lockAccounts(manager, PERSONAL, 1, 5)).resolves.toMatchObject({ counterpart: null });
    });

    it('answers the uniform 404 when the path account is not the owner\'s', async () => {
      const { resolver, manager } = setup([buildAccount({ id: 1, userId: 8 }), buildAccount({ id: 5 })]);

      await expect(resolver.lockAccounts(manager, PERSONAL, 1, 5)).rejects.toEqual(ownerNotFound());
    });

    it('never reads a personal account in an organization context', async () => {
      const { resolver, manager } = setup([buildAccount({ id: 1, userId: null, organizationId: 3 }), buildAccount({ id: 5 })]);

      await expect(resolver.lockAccounts(manager, ORGANIZATION as OwnerContext, 1, 5)).resolves.toMatchObject({ counterpart: null });
    });
  });

  describe('check', () => {
    const { resolver } = setup();

    it.each(['regular', 'debt', 'investment'])('accepts a %s counterpart account', (type) => {
      const counterpart = buildAccount({ id: 5, type });

      expect(resolver.check(PATH, counterpart)).toBe(counterpart);
    });

    it('answers TRANSFER_SAME_ACCOUNT for the path account', () => {
      expect(() => resolver.check(PATH, PATH)).toThrow(transferSameAccount());
    });

    it.each([
      ['another owner\'s transaction', null],
      ['an archived counterpart account', buildAccount({ id: 5, archivedAt: new Date() })],
      ['a provider_expense counterpart account', buildAccount({ id: 5, type: 'provider_expense' })],
    ])('answers the identical 422 for %s', (_label, counterpart) => {
      let thrown: unknown;

      try {
        resolver.check(PATH, counterpart);
      } catch (error) {
        thrown = error;
      }

      expect(thrown).toEqual(transactionNotFoundInBody());
      expect((thrown as ReturnType<typeof transactionNotFoundInBody>).getResponse()).toEqual({
        code: 'TRANSACTION_NOT_FOUND',
        message: 'transaction not found',
      });
    });

    it('answers CURRENCY_MISMATCH for another currency', () => {
      expect(() => resolver.check(PATH, buildAccount({ id: 5, currency: 'USD' }))).toThrow(currencyMismatch());
    });
  });
});
