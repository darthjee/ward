import type { BankModuleLoader } from '../../../src/bank/bank-module.loader.js';

export function fakeLoader() {
  const accounts = {
    list: jest.fn(async () => []),
    create: jest.fn(async () => ({ id: 1 })),
    find: jest.fn(async () => ({ id: 1 })),
    update: jest.fn(async () => ({ id: 1 })),
    delete: jest.fn(async () => undefined),
    archive: jest.fn(async () => ({ id: 1 })),
    unarchive: jest.fn(async () => ({ id: 1 })),
  };
  const transactions = {
    ledger: jest.fn(async () => ({ transactions: [] })),
    create: jest.fn(async () => ({ id: 2 })),
    update: jest.fn(async () => ({ id: 2 })),
    delete: jest.fn(async () => undefined),
  };
  const transfers = {
    create: jest.fn(async () => ({ transfer: { id: 3 } })),
    link: jest.fn(async () => ({ transfer: { id: 4 } })),
    unlink: jest.fn(async () => undefined),
  };
  const accountant = {
    preview: jest.fn(async () => ({ charges: [] })),
    markSent: jest.fn(async () => ({ charges: [] })),
    markUnsent: jest.fn(async () => ({ charges: [] })),
  };
  const categories = {
    list: jest.fn(async () => []),
    create: jest.fn(async () => ({ id: 5 })),
    update: jest.fn(async () => ({ id: 5 })),
    delete: jest.fn(async () => undefined),
    archive: jest.fn(async () => ({ id: 5 })),
    unarchive: jest.fn(async () => ({ id: 5 })),
  };
  const services = jest.fn(async () => ({ accounts, accountant, categories, transactions, transfers }));

  return { loader: { services } as unknown as BankModuleLoader, services, accounts, accountant, categories, transactions, transfers };
}
