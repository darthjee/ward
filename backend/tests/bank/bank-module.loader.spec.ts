import { AccountantService } from '../../src/bank/accountant/accountant.service.js';
import { AccountService } from '../../src/bank/accounts/account.service.js';
import { BankModuleLoader } from '../../src/bank/bank-module.loader.js';
import { BankModule } from '../../src/bank/bank.module.js';
import { BillHistoryService } from '../../src/bank/bills/bill-history.service.js';
import { BillPaymentService } from '../../src/bank/bills/bill-payment.service.js';
import { BillService } from '../../src/bank/bills/bill.service.js';
import { CalendarService } from '../../src/bank/calendar/calendar.service.js';
import { CategoryService } from '../../src/bank/categories/category.service.js';
import { HistoryService } from '../../src/bank/history/history.service.js';
import { ReconciliationService } from '../../src/bank/reconciliations/reconciliation.service.js';
import { TransactionService } from '../../src/bank/transactions/transaction.service.js';
import { TransferOccurrenceService } from '../../src/bank/transfer-schedules/transfer-occurrence.service.js';
import { TransferScheduleLifecycleService } from '../../src/bank/transfer-schedules/transfer-schedule-lifecycle.service.js';
import { TransferScheduleService } from '../../src/bank/transfer-schedules/transfer-schedule.service.js';
import { TransferService } from '../../src/bank/transfers/transfer.service.js';

describe('BankModuleLoader', () => {
  it('loads BankModule through the lazy loader and resolves its services', async () => {
    const accounts = { name: 'accounts' };
    const accountant = { name: 'accountant' };
    const billHistory = { name: 'billHistory' };
    const billPayments = { name: 'billPayments' };
    const bills = { name: 'bills' };
    const calendar = { name: 'calendar' };
    const categories = { name: 'categories' };
    const history = { name: 'history' };
    const reconciliations = { name: 'reconciliations' };
    const transactions = { name: 'transactions' };
    const transfers = { name: 'transfers' };
    const transferSchedules = { name: 'transferSchedules' };
    const transferScheduleLifecycle = { name: 'transferScheduleLifecycle' };
    const transferOccurrences = { name: 'transferOccurrences' };
    const byToken = new Map<unknown, object>([
      [AccountService, accounts],
      [AccountantService, accountant],
      [BillHistoryService, billHistory],
      [BillPaymentService, billPayments],
      [BillService, bills],
      [CalendarService, calendar],
      [CategoryService, categories],
      [HistoryService, history],
      [ReconciliationService, reconciliations],
      [TransactionService, transactions],
      [TransferService, transfers],
      [TransferScheduleService, transferSchedules],
      [TransferScheduleLifecycleService, transferScheduleLifecycle],
      [TransferOccurrenceService, transferOccurrences],
    ]);
    const moduleRef = { get: jest.fn((token: unknown) => byToken.get(token)) };
    const lazy = { loadOnFirstRequest: jest.fn(async (load: () => unknown) => {
      expect(await load()).toBe(BankModule);
      return moduleRef;
    }) };

    const services = await new BankModuleLoader(lazy as never).services();

    expect(lazy.loadOnFirstRequest).toHaveBeenCalledTimes(1);
    expect(moduleRef.get).toHaveBeenCalledWith(AccountService);
    expect(moduleRef.get).toHaveBeenCalledWith(AccountantService);
    expect(moduleRef.get).toHaveBeenCalledWith(ReconciliationService);
    expect(moduleRef.get).toHaveBeenCalledWith(TransactionService);
    expect(moduleRef.get).toHaveBeenCalledWith(TransferService);
    expect(moduleRef.get).toHaveBeenCalledWith(CalendarService);
    expect(moduleRef.get).toHaveBeenCalledWith(BillService);
    expect(moduleRef.get).toHaveBeenCalledWith(CategoryService);
    expect(moduleRef.get).toHaveBeenCalledWith(HistoryService);
    expect(moduleRef.get).toHaveBeenCalledWith(BillPaymentService);
    expect(moduleRef.get).toHaveBeenCalledWith(BillHistoryService);
    expect(services).toEqual({ accounts, accountant, billHistory, billPayments, bills, calendar, categories, history, reconciliations, transactions, transfers, transferSchedules, transferScheduleLifecycle, transferOccurrences });
  });
});
