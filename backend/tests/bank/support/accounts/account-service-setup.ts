import type { ConflictException } from '@nestjs/common';
import type { AccountTypeHandler } from '../../../../src/bank/account-types/account-type-handler.js';
import { AccountTypeRegistry } from '../../../../src/bank/account-types/account-type.registry.js';
import { DebtAccountHandler } from '../../../../src/bank/account-types/debt-account.handler.js';
import { defaultDebtState } from '../../../../src/bank/account-types/debt-details.js';
import { InvestmentAccountHandler } from '../../../../src/bank/account-types/investment-account.handler.js';
import { defaultInvestmentState } from '../../../../src/bank/account-types/investment-details.js';
import { ProviderExpenseAccountHandler } from '../../../../src/bank/account-types/provider-expense-account.handler.js';
import { defaultProviderExpenseState } from '../../../../src/bank/account-types/provider-expense-details.js';
import { RegularAccountHandler } from '../../../../src/bank/account-types/regular-account.handler.js';
import { AccountService } from '../../../../src/bank/accounts/account.service.js';
import type { CreateAccountDto } from '../../../../src/bank/accounts/dto/create-account.dto.js';
import type { UpdateAccountDto } from '../../../../src/bank/accounts/dto/update-account.dto.js';
import { Account } from '../../../../src/bank/entities/account.entity.js';
import { DebtDetails } from '../../../../src/bank/entities/debt-details.entity.js';
import { InvestmentDetails } from '../../../../src/bank/entities/investment-details.entity.js';
import { ProviderBill } from '../../../../src/bank/entities/provider-bill.entity.js';
import { ProviderExpenseDetails } from '../../../../src/bank/entities/provider-expense-details.entity.js';
import { buildAccount, NO_BILLS_SUMMARY, NO_RECONCILIATION } from '../../account.test-support.js';

export const NO_SCHEDULE_CHECK = { validate: async () => undefined } as never;

export const STORED_DEBT = {
  ...defaultDebtState(),
  accountId: 1,
  interestRate: '1.9900',
  interestPeriod: 'monthly',
  instalmentAmount: 50000n,
  instalmentFrequency: 'yearly',
  dueDay: 10,
  dueMonth: 3,
};

export const STORED_INVESTMENT = {
  ...defaultInvestmentState(),
  accountId: 1,
  kind: 'fixed_income',
  yieldRate: '1.1000',
  yieldPeriod: 'monthly',
};

export const STORED_PROVIDER_EXPENSE = {
  ...defaultProviderExpenseState(),
  accountId: 1,
  providerTaxId: '12.345.678/0001-90',
};

export type AccountServiceType = 'regular' | 'debt' | 'investment' | 'provider_expense';

export interface AccountServiceSetupOptions {
  /** The account profile, which selects the registered handlers and the doubles' defaults. */
  type?: AccountServiceType;
  /** The stored account; an explicit `null` means "no such account". */
  account?: Account | null;
  /** The stored details rows of the typed profiles (default: the type's stored fixture). */
  details?: object[];
  /** The schedule check handed to the service (default: always valid). */
  schedule?: unknown;
}

interface ReconciliationDoubles {
  hasAny: jest.Mock;
  latestFinished: jest.Mock;
  openStatement: jest.Mock;
}

type Handlers = () => { handlers: AccountTypeHandler[]; investmentHandler: InvestmentAccountHandler };

const DETAILS: Record<Exclude<AccountServiceType, 'regular'>, { entity: new () => object; stored: object }> = {
  debt: { entity: DebtDetails, stored: STORED_DEBT },
  investment: { entity: InvestmentDetails, stored: STORED_INVESTMENT },
  provider_expense: { entity: ProviderExpenseDetails, stored: STORED_PROVIDER_EXPENSE },
};

const HANDLERS: Record<AccountServiceType, Handlers> = {
  regular: () => ({ handlers: [new RegularAccountHandler()], investmentHandler: new InvestmentAccountHandler() }),
  debt: () => ({
    handlers: [new RegularAccountHandler(), new DebtAccountHandler()],
    investmentHandler: new InvestmentAccountHandler(),
  }),
  investment: () => {
    const investmentHandler = new InvestmentAccountHandler();

    return { handlers: [new RegularAccountHandler(), new DebtAccountHandler(), investmentHandler], investmentHandler };
  },
  provider_expense: () => {
    const investmentHandler = new InvestmentAccountHandler();

    return {
      handlers: [
        new RegularAccountHandler(),
        new DebtAccountHandler(),
        investmentHandler,
        new ProviderExpenseAccountHandler(NO_BILLS_SUMMARY),
      ],
      investmentHandler,
    };
  },
};

/**
 * The stored account when the options leave it out: a fresh one of the profile's type.
 * @param {AccountServiceType} type - The account profile.
 * @returns {Account} The default stored account.
 */
function defaultAccount(type: AccountServiceType): Account {
  return type === 'investment' ? buildAccount({ type, openingBalance: 0n }) : buildAccount({ type });
}

/**
 * Builds the `AccountService` over mocked repositories of the given profile. Every double is created
 * on each call, so specs never share state.
 * @param {AccountServiceSetupOptions} [options] - The profile type, stored account, details and schedule check.
 * @returns {object} The service, its collaborators and the recording doubles.
 */
export function setupAccountService(options: AccountServiceSetupOptions = {}) {
  const type = options.type ?? 'regular';
  const account = options.account === undefined ? defaultAccount(type) : options.account;
  const schedule = options.schedule ?? NO_SCHEDULE_CHECK;
  const regular = type === 'regular';
  const accountLocks: unknown[] = [];
  const accountSave = jest.fn(async (saved: Account) => ({ ...saved, id: regular ? 99 : (saved.id ?? 99) }));
  // `findOne` is the account row re-read under the write lock (`lockAccount`).
  const findOne = jest.fn(async (lockOptions?: { lock?: unknown }) => {
    if (lockOptions?.lock) accountLocks.push(lockOptions);
    return type === 'provider_expense' && !lockOptions?.lock ? null : account;
  });
  const detailsSave = jest.fn(async (row: object) => row);
  const detailsFind = jest.fn(async () => {
    const entity = regular ? Object : DETAILS[type].entity;

    return (options.details ?? (regular ? [] : [DETAILS[type].stored])).map((row) => Object.assign(new entity(), row));
  });
  const billsRepo = { find: jest.fn(async () => []), save: jest.fn(async (row: object) => row) };
  const accountRepo = { save: accountSave, findOne, ...(type === 'provider_expense' ? { findOneBy: jest.fn(async () => null) } : {}) };
  const repositoryFor = (entity: unknown): object => {
    if (entity === Account || regular) return accountRepo;
    return entity === ProviderBill ? billsRepo : { save: detailsSave, find: detailsFind };
  };
  const manager: { getRepository: jest.Mock; transaction: jest.Mock } = {
    getRepository: jest.fn(repositoryFor),
    transaction: jest.fn(async (work: (m: unknown) => Promise<unknown>) => work(manager)),
  };
  const accountRepository = {
    find: jest.fn(async (): Promise<Account[]> => (regular ? [] : [account as Account])),
    findOneBy: jest.fn(async () => account),
    create: jest.fn((fields: Partial<Account>) => buildAccount({ id: undefined, ...fields })),
    save: jest.fn(async (saved: Account) => saved),
    delete: jest.fn(async () => ({})),
    manager,
  };
  const balances = {
    currentBalances: jest.fn(async (accounts: Account[]) =>
      regular ? new Map(accounts.map((row) => [row.id, row.openingBalance + 1n])) : new Map()),
    hasTransactions: jest.fn(async () => false),
  };
  const reconciliation: ReconciliationDoubles = regular
    ? { hasAny: jest.fn(async () => false), latestFinished: jest.fn(async () => null), openStatement: jest.fn(async () => null) }
    : (NO_RECONCILIATION as unknown as ReconciliationDoubles);
  const { handlers, investmentHandler } = HANDLERS[type]();
  const registry = new AccountTypeRegistry(handlers);
  const service = new AccountService(
    accountRepository as never, registry, balances as never, { defaultCurrency: 'BRL' }, schedule as never, reconciliation as never,
  );

  return {
    service, registry, accountRepository, balances, manager, lockedManager: manager, reconciliation, accountLocks,
    accountSave, transactionalSave: accountSave, detailsSave, detailsFind, investmentHandler, billsRepo,
  };
}

/**
 * Builds a create body, named "Nubank" unless the fields say otherwise.
 * @param {Partial<CreateAccountDto>} [fields] - The fields to override.
 * @returns {CreateAccountDto} The create body.
 */
export const createDto = (fields: Partial<CreateAccountDto> = {}): CreateAccountDto =>
  ({ name: 'Nubank', ...fields }) as CreateAccountDto;

/**
 * Builds an update body.
 * @param {Partial<UpdateAccountDto>} fields - The fields to change.
 * @returns {UpdateAccountDto} The update body.
 */
export const updateDto = (fields: Partial<UpdateAccountDto>): UpdateAccountDto => fields as UpdateAccountDto;

/**
 * Awaits a promise that must reject with an HTTP exception and answers its `code`.
 * @param {Promise<unknown>} promise - The call expected to reject.
 * @returns {Promise<unknown>} The error code carried by the rejection.
 */
export async function codeOf(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return ((error as ConflictException).getResponse() as { code?: string }).code;
  }
  throw new Error('expected a rejection');
}
