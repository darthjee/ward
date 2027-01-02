import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ACCOUNT_TYPE_HANDLERS, type AccountTypeHandler } from './account-types/account-type-handler.js';
import { AccountTypeRegistry } from './account-types/account-type.registry.js';
import { CreditCardAccountHandler } from './account-types/credit-card-account.handler.js';
import { DebtAccountHandler } from './account-types/debt-account.handler.js';
import { InvestmentAccountHandler } from './account-types/investment-account.handler.js';
import { ProviderExpenseAccountHandler } from './account-types/provider-expense-account.handler.js';
import { RegularAccountHandler } from './account-types/regular-account.handler.js';
import { AccountantChargesQuery } from './accountant/accountant-charges.query.js';
import { AccountantService } from './accountant/accountant.service.js';
import { AccountBalancesQuery } from './accounts/account-balances.query.js';
import { AccountScheduleValidator } from './accounts/account-schedule.validator.js';
import { AccountService } from './accounts/account.service.js';
import { PayingAccountResolver } from './accounts/paying-account.resolver.js';
import { BankConfigModule } from './bank-config.module.js';
import { BillHistoryService } from './bills/bill-history.service.js';
import { BillPaymentService } from './bills/bill-payment.service.js';
import { BillPaymentWriter } from './bills/bill-payment.writer.js';
import { BillSourceResolver } from './bills/bill-source.resolver.js';
import { BillService } from './bills/bill.service.js';
import { CardStatementBalancesQuery } from './bills/card-statement-balances.query.js';
import { CalendarQuery } from './calendar/calendar.query.js';
import { CalendarService } from './calendar/calendar.service.js';
import { CategoryService } from './categories/category.service.js';
import { Account } from './entities/account.entity.js';
import { BillPayment } from './entities/bill-payment.entity.js';
import { Category } from './entities/category.entity.js';
import { CreditCardDetails } from './entities/credit-card-details.entity.js';
import { DebtDetails } from './entities/debt-details.entity.js';
import { InvestmentDetails } from './entities/investment-details.entity.js';
import { ProviderBill } from './entities/provider-bill.entity.js';
import { ProviderExpenseDetails } from './entities/provider-expense-details.entity.js';
import { Reconciliation } from './entities/reconciliation.entity.js';
import { ReminderDelivery } from './entities/reminder-delivery.entity.js';
import { ReminderNotification } from './entities/reminder-notification.entity.js';
import { ReminderPreference } from './entities/reminder-preference.entity.js';
import { Transaction } from './entities/transaction.entity.js';
import { TransferOccurrence } from './entities/transfer-occurrence.entity.js';
import { TransferSchedule } from './entities/transfer-schedule.entity.js';
import { Transfer } from './entities/transfer.entity.js';
import { HistoryQuery } from './history/history.query.js';
import { HistoryService } from './history/history.service.js';
import { ProviderBillPaymentService } from './provider-bills/provider-bill-payment.service.js';
import { ProviderBillResolver } from './provider-bills/provider-bill.resolver.js';
import { ProviderBillService } from './provider-bills/provider-bill.service.js';
import { ProviderBillsSummaryQuery } from './provider-bills/provider-bills-summary.query.js';
import { ReconciliationLifecycleWriter } from './reconciliations/reconciliation-lifecycle.writer.js';
import { ReconciliationTicksWriter } from './reconciliations/reconciliation-ticks.writer.js';
import { ReconciliationViewer } from './reconciliations/reconciliation-viewer.js';
import { ReconciliationQuery } from './reconciliations/reconciliation.query.js';
import { ReconciliationService } from './reconciliations/reconciliation.service.js';
import { ReminderNotificationService } from './reminders/reminder-notification.service.js';
import { ReminderPreferenceService } from './reminders/reminder-preference.service.js';
import { BillLinkQuery } from './transactions/bill-link.query.js';
import { LedgerQuery } from './transactions/ledger.query.js';
import { PaymentGeneratedQuery } from './transactions/payment-generated.query.js';
import { TransactionService } from './transactions/transaction.service.js';
import { TransactionWriter } from './transactions/transaction.writer.js';
import { CounterpartTransactionResolver } from './transfer-links/counterpart-transaction.resolver.js';
import { TransferLinkWriter } from './transfer-links/transfer-link.writer.js';
import { ScheduleSweepWriter } from './transfer-schedules/schedule-sweep.writer.js';
import { TransferOccurrenceQuery } from './transfer-schedules/transfer-occurrence.query.js';
import { TransferOccurrenceService } from './transfer-schedules/transfer-occurrence.service.js';
import { TransferScheduleLifecycleService } from './transfer-schedules/transfer-schedule-lifecycle.service.js';
import {
  TRANSFER_SWEEP_CLOCK,
  TransferScheduleSweepService,
} from './transfer-schedules/transfer-schedule-sweep.service.js';
import { TransferSchedulePresenter } from './transfer-schedules/transfer-schedule.presenter.js';
import { TransferScheduleQuery } from './transfer-schedules/transfer-schedule.query.js';
import { TransferScheduleService } from './transfer-schedules/transfer-schedule.service.js';
import { TransferCounterpartQuery } from './transfers/transfer-counterpart.query.js';
import { TransferDestinationResolver } from './transfers/transfer-destination.resolver.js';
import { TransferPairWriter } from './transfers/transfer-pair.writer.js';
import { TransferService } from './transfers/transfer.service.js';
import { TransferWriter } from './transfers/transfer.writer.js';

// Re-exported so the resident `BankModuleLoader` reaches the service classes
// only through its dynamic `import()` of this file.
export { AccountService } from './accounts/account.service.js';
export { AccountantService } from './accountant/accountant.service.js';
export { BillHistoryService } from './bills/bill-history.service.js';
export { BillPaymentService } from './bills/bill-payment.service.js';
export { BillService } from './bills/bill.service.js';
export { CalendarService } from './calendar/calendar.service.js';
export { CategoryService } from './categories/category.service.js';
export { HistoryService } from './history/history.service.js';
export { ProviderBillPaymentService } from './provider-bills/provider-bill-payment.service.js';
export { ProviderBillService } from './provider-bills/provider-bill.service.js';
export { ReconciliationService } from './reconciliations/reconciliation.service.js';
export { ReminderNotificationService } from './reminders/reminder-notification.service.js';
export { ReminderPreferenceService } from './reminders/reminder-preference.service.js';
export { TransactionService } from './transactions/transaction.service.js';
export { TransferOccurrenceService } from './transfer-schedules/transfer-occurrence.service.js';
export { TransferScheduleLifecycleService } from './transfer-schedules/transfer-schedule-lifecycle.service.js';
export { TransferScheduleSweepService } from './transfer-schedules/transfer-schedule-sweep.service.js';
export { TransferScheduleService } from './transfer-schedules/transfer-schedule.service.js';
export { TransferService } from './transfers/transfer.service.js';

/**
 * The lazy `bank` domain module: every service, query and piece of business
 * logic of the bank. **Never imported by `AppModule`** — the resident
 * `BankRoutesModule` controllers load it on the first bank request through
 * `LazyModuleLoaderService#loadOnFirstRequest()`. The entities themselves are
 * registered resident (see `BankRoutesModule`) so their metadata exists
 * before the `DataSource` initialises; this `forFeature` only provides the
 * repositories inside the lazy graph.
 *
 * A later account type registers its handler by adding it to `providers`
 * and to the `ACCOUNT_TYPE_HANDLERS` factory's `inject` list.
 */
@Module({
  imports: [TypeOrmModule.forFeature([
    Account,
    ProviderBill,
    BillPayment,
    DebtDetails,
    InvestmentDetails,
    ProviderExpenseDetails,
    CreditCardDetails,
    Reconciliation,
    Transfer,
    Transaction,
    Category,
    ReminderPreference,
    ReminderDelivery,
    ReminderNotification,
    TransferSchedule,
    TransferOccurrence,
  ]), BankConfigModule],
  providers: [
    RegularAccountHandler,
    DebtAccountHandler,
    InvestmentAccountHandler,
    ProviderExpenseAccountHandler,
    CreditCardAccountHandler,
    {
      provide: ACCOUNT_TYPE_HANDLERS,
      inject: [
        RegularAccountHandler,
        DebtAccountHandler,
        InvestmentAccountHandler,
        ProviderExpenseAccountHandler,
        CreditCardAccountHandler,
      ],
      useFactory: (...handlers: AccountTypeHandler[]): AccountTypeHandler[] => handlers,
    },
    AccountTypeRegistry,
    AccountBalancesQuery,
    ProviderBillsSummaryQuery,
    ReconciliationQuery,
    PayingAccountResolver,
    ProviderBillResolver,
    AccountScheduleValidator,
    AccountService,
    AccountantChargesQuery,
    AccountantService,
    BillHistoryService,
    BillLinkQuery,
    BillPaymentService,
    BillPaymentWriter,
    BillService,
    BillSourceResolver,
    CardStatementBalancesQuery,
    CalendarQuery,
    CalendarService,
    CategoryService,
    CounterpartTransactionResolver,
    HistoryQuery,
    HistoryService,
    LedgerQuery,
    PaymentGeneratedQuery,
    ProviderBillPaymentService,
    ProviderBillService,
    ReconciliationLifecycleWriter,
    ReconciliationService,
    ReconciliationTicksWriter,
    ReconciliationViewer,
    ReminderNotificationService,
    ReminderPreferenceService,
    ScheduleSweepWriter,
    TransactionService,
    TransactionWriter,
    TransferCounterpartQuery,
    TransferDestinationResolver,
    TransferLinkWriter,
    TransferPairWriter,
    TransferOccurrenceQuery,
    TransferOccurrenceService,
    TransferScheduleLifecycleService,
    TransferSchedulePresenter,
    TransferScheduleQuery,
    TransferScheduleService,
    { provide: TRANSFER_SWEEP_CLOCK, useValue: (): Date => new Date() },
    TransferScheduleSweepService,
    TransferService,
    TransferWriter,
  ],
  exports: [
    AccountService,
    AccountantService,
    BillHistoryService,
    BillPaymentService,
    BillService,
    CalendarService,
    CategoryService,
    HistoryService,
    ProviderBillPaymentService,
    ProviderBillResolver,
    ProviderBillService,
    ReconciliationService,
    ReminderNotificationService,
    ReminderPreferenceService,
    TransactionService,
    TransferOccurrenceService,
    TransferScheduleLifecycleService,
    TransferScheduleService,
    TransferScheduleSweepService,
    TransferService,
  ],
})
// NestJS module classes are intentionally empty; all behavior lives in @Module().
// eslint-disable-next-line @typescript-eslint/no-extraneous-class
export class BankModule {}
