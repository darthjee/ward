import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccountantController } from './accountant/accountant.controller.js';
import { AccountsController } from './accounts/accounts.controller.js';
import { BankConfigModule } from './bank-config.module.js';
import { BankModuleLoader } from './bank-module.loader.js';
import { BillPaymentsController } from './bills/bill-payments.controller.js';
import { BillsController } from './bills/bills.controller.js';
import { CalendarController } from './calendar/calendar.controller.js';
import { CategoriesController } from './categories/categories.controller.js';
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
import { HistoryController } from './history/history.controller.js';
import { ProviderBillPaymentsController } from './provider-bills/provider-bill-payments.controller.js';
import { ProviderBillsController } from './provider-bills/provider-bills.controller.js';
import { ReconciliationsController } from './reconciliations/reconciliations.controller.js';
import { ReminderNotificationsController } from './reminders/reminder-notifications.controller.js';
import { ReminderSweepController } from './reminders/reminder-sweep.controller.js';
import { ReminderSweepGuard } from './reminders/reminder-sweep.guard.js';
import { ReminderSweepLoader } from './reminders/reminder-sweep.loader.js';
import { RemindersController } from './reminders/reminders.controller.js';
import { SettingsController } from './settings.controller.js';
import { TransactionsController } from './transactions/transactions.controller.js';
import { TransferLinksController } from './transfer-links/transfer-links.controller.js';
import { TransferScheduleSweepController } from './transfer-schedules/transfer-schedule-sweep.controller.js';
import { TransferScheduleSweepGuard } from './transfer-schedules/transfer-schedule-sweep.guard.js';
import { TransferSchedulesController } from './transfer-schedules/transfer-schedules.controller.js';
import { TransfersController } from './transfers/transfers.controller.js';
import { LazyModuleLoaderService } from '../core/lazy-module-loader.service.js';

/**
 * The resident part of the lazy `bank` module, imported by `AppModule`:
 * - the thin controllers (Nest registers routes only at boot, so a lazily
 *   loaded module cannot declare them);
 * - the entity registration (`forFeature`), so the metadata exists before the
 *   `DataSource` initialises (`autoLoadEntities` only sees entities whose
 *   `forFeature` ran at boot);
 * - the boot-validated `BANK_CONFIG`.
 *
 * Every service, query and piece of business logic stays in the lazy
 * `BankModule`, loaded on the first bank request through
 * {@link BankModuleLoader}. `LazyModuleLoaderService` is listed here because
 * `AppModule` does not export it (it is stateless; Nest's `LazyModuleLoader`
 * caches the loaded module).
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
  controllers: [
    AccountsController,
    TransactionsController,
    HistoryController,
    TransfersController,
    TransferLinksController,
    TransferSchedulesController,
    SettingsController,
    AccountantController,
    BillsController,
    BillPaymentsController,
    ProviderBillsController,
    ProviderBillPaymentsController,
    ReconciliationsController,
    CalendarController,
    CategoriesController,
    RemindersController,
    ReminderNotificationsController,
    ReminderSweepController,
    TransferScheduleSweepController,
  ],
  providers: [LazyModuleLoaderService, BankModuleLoader, ReminderSweepGuard, ReminderSweepLoader, TransferScheduleSweepGuard],
})
// NestJS module classes are intentionally empty; all behavior lives in @Module().
// eslint-disable-next-line @typescript-eslint/no-extraneous-class
export class BankRoutesModule {}
