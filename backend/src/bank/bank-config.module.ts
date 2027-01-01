import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BANK_CONFIG, buildBankConfig, type BankConfig } from './bank.config.js';
import { buildReminderConfig, REMINDER_CONFIG, type ReminderConfig } from './reminders/reminder.config.js';
import {
  buildTransferSweepConfig,
  TRANSFER_SWEEP_CONFIG,
  type TransferSweepConfig,
} from './transfer-schedules/transfer-sweep.config.js';

/**
 * Resident bank configuration module. Resolves `BANK_DEFAULT_CURRENCY` into
 * the frozen {@link BankConfig} at boot (so an unsupported value fails
 * startup) and exports it under {@link BANK_CONFIG} for both the resident
 * bank routes and the lazy `BankModule`. Does the same for the bill-reminder
 * variables, under {@link REMINDER_CONFIG}, and for the scheduled-transfer
 * sweep secret, under {@link TRANSFER_SWEEP_CONFIG}.
 */
@Module({
  providers: [
    {
      provide: BANK_CONFIG,
      inject: [ConfigService],
      useFactory: (configService: ConfigService): BankConfig => buildBankConfig(configService),
    },
    {
      provide: REMINDER_CONFIG,
      inject: [ConfigService],
      useFactory: (configService: ConfigService): ReminderConfig => buildReminderConfig(configService),
    },
    {
      provide: TRANSFER_SWEEP_CONFIG,
      inject: [ConfigService],
      useFactory: (configService: ConfigService): TransferSweepConfig => buildTransferSweepConfig(configService),
    },
  ],
  exports: [BANK_CONFIG, REMINDER_CONFIG, TRANSFER_SWEEP_CONFIG],
})
// NestJS module classes are intentionally empty; all behavior lives in @Module().
// eslint-disable-next-line @typescript-eslint/no-extraneous-class
export class BankConfigModule {}
