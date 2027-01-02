import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReminderDeliveryClaimService } from './reminder-delivery-claim.service.js';
import { ReminderInAppDeliveryService } from './reminder-in-app-delivery.service.js';
import { ReminderMailer } from './reminder-mailer.js';
import { REMINDER_CLOCK, ReminderSweepService } from './reminder-sweep.service.js';
import { AuthModule } from '../../auth/auth.module.js';
import { MailModule } from '../../mail/mail.module.js';
import { BankConfigModule } from '../bank-config.module.js';
import { BankModule } from '../bank.module.js';
import { ReminderDelivery } from '../entities/reminder-delivery.entity.js';
import { ReminderNotification } from '../entities/reminder-notification.entity.js';
import { ReminderPreference } from '../entities/reminder-preference.entity.js';

// Re-exported so the resident `ReminderSweepLoader` reaches the class only through its
// dynamic `import()` of this file.
export { ReminderSweepService } from './reminder-sweep.service.js';

/**
 * The lazy reminder sweep, loaded by the first authorised sweep call. Separate from
 * `BankModule` so that serving the bank routes never pulls in the Auth graph. `AuthModule` and
 * `MailModule` are the booted, always-on instances; `BankModule` supplies the Calendar.
 */
@Module({
  imports: [
    AuthModule,
    MailModule,
    BankConfigModule,
    BankModule,
    TypeOrmModule.forFeature([ReminderPreference, ReminderDelivery, ReminderNotification]),
  ],
  providers: [
    { provide: REMINDER_CLOCK, useValue: (): Date => new Date() },
    ReminderDeliveryClaimService,
    ReminderInAppDeliveryService,
    ReminderMailer,
    ReminderSweepService,
  ],
})
// NestJS module classes are intentionally empty; all behavior lives in @Module().
// eslint-disable-next-line @typescript-eslint/no-extraneous-class
export class BankReminderSweepModule {}
