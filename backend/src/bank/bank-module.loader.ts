import { Injectable } from '@nestjs/common';
import type { AccountantService } from './accountant/accountant.service.js';
import type { AccountService } from './accounts/account.service.js';
import type { BillHistoryService } from './bills/bill-history.service.js';
import type { BillPaymentService } from './bills/bill-payment.service.js';
import type { BillService } from './bills/bill.service.js';
import type { CalendarService } from './calendar/calendar.service.js';
import type { CategoryService } from './categories/category.service.js';
import type { HistoryService } from './history/history.service.js';
import type { ProviderBillPaymentService } from './provider-bills/provider-bill-payment.service.js';
import type { ProviderBillService } from './provider-bills/provider-bill.service.js';
import type { ReconciliationService } from './reconciliations/reconciliation.service.js';
import type { ReminderNotificationService } from './reminders/reminder-notification.service.js';
import type { ReminderPreferenceService } from './reminders/reminder-preference.service.js';
import type { TransactionService } from './transactions/transaction.service.js';
import type { TransferOccurrenceService } from './transfer-schedules/transfer-occurrence.service.js';
import type { TransferScheduleLifecycleService } from './transfer-schedules/transfer-schedule-lifecycle.service.js';
import type { TransferScheduleSweepService } from './transfer-schedules/transfer-schedule-sweep.service.js';
import type { TransferScheduleService } from './transfer-schedules/transfer-schedule.service.js';
import type { TransferService } from './transfers/transfer.service.js';
import { LazyModuleLoaderService } from '../core/lazy-module-loader.service.js';

/**
 * The lazy `BankModule`'s services, as resolved by {@link BankModuleLoader}.
 */
export interface BankServices {
  accounts: AccountService;
  accountant: AccountantService;
  billHistory: BillHistoryService;
  billPayments: BillPaymentService;
  bills: BillService;
  calendar: CalendarService;
  categories: CategoryService;
  history: HistoryService;
  providerBillPayments: ProviderBillPaymentService;
  providerBills: ProviderBillService;
  reconciliations: ReconciliationService;
  reminderNotifications: ReminderNotificationService;
  reminders: ReminderPreferenceService;
  transactions: TransactionService;
  transferOccurrences: TransferOccurrenceService;
  transferScheduleLifecycle: TransferScheduleLifecycleService;
  transferScheduleSweep: TransferScheduleSweepService;
  transferSchedules: TransferScheduleService;
  transfers: TransferService;
}

/**
 * Resident helper loading the lazy `BankModule` on the first bank request
 * (Nest's `LazyModuleLoader` caches it afterwards) and resolving its
 * services. The service classes are reached only through the dynamic
 * `import()` (controllers import their types only), so not even their code is
 * loaded before the first bank request.
 */
@Injectable()
export class BankModuleLoader {
  private readonly lazyModuleLoader: LazyModuleLoaderService;

  /**
   * @param {LazyModuleLoaderService} lazyModuleLoader - Core's lazy-module wrapper.
   */
  constructor(lazyModuleLoader: LazyModuleLoaderService) {
    this.lazyModuleLoader = lazyModuleLoader;
  }

  /**
   * @returns {Promise<BankServices>} The lazy module's services, loading the
   *   module first when needed.
   */
  async services(): Promise<BankServices> {
    const bank = await import('./bank.module.js');
    const moduleRef = await this.lazyModuleLoader.loadOnFirstRequest(() => bank.BankModule);

    return {
      accounts: moduleRef.get(bank.AccountService),
      accountant: moduleRef.get(bank.AccountantService),
      billHistory: moduleRef.get(bank.BillHistoryService),
      billPayments: moduleRef.get(bank.BillPaymentService),
      bills: moduleRef.get(bank.BillService),
      calendar: moduleRef.get(bank.CalendarService),
      categories: moduleRef.get(bank.CategoryService),
      history: moduleRef.get(bank.HistoryService),
      providerBillPayments: moduleRef.get(bank.ProviderBillPaymentService),
      providerBills: moduleRef.get(bank.ProviderBillService),
      reconciliations: moduleRef.get(bank.ReconciliationService),
      reminderNotifications: moduleRef.get(bank.ReminderNotificationService),
      reminders: moduleRef.get(bank.ReminderPreferenceService),
      transactions: moduleRef.get(bank.TransactionService),
      transferOccurrences: moduleRef.get(bank.TransferOccurrenceService),
      transferScheduleLifecycle: moduleRef.get(bank.TransferScheduleLifecycleService),
      transferScheduleSweep: moduleRef.get(bank.TransferScheduleSweepService),
      transferSchedules: moduleRef.get(bank.TransferScheduleService),
      transfers: moduleRef.get(bank.TransferService),
    };
  }
}
