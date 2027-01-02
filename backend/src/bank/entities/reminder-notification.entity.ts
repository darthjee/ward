import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import type { ReminderKind } from './reminder-delivery.entity.js';

/**
 * One in-app reminder (see
 * `docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/model.md`). Owns table
 * `bank_reminder_notifications`. The row **is** the delivery. Every id is a logical reference (no
 * FK). The occurrence identity is `userId`, `kind`, `sourceAccountId`, `sourceBillId` and
 * `nominalDate`. Names, amount and currency are snapshots; `readAt` is the only column written
 * after the insert.
 */
@Entity('bank_reminder_notifications')
export class ReminderNotification {
  @PrimaryGeneratedColumn()
    id!: number;

  @Column({ name: 'user_id', type: 'int' })
    userId!: number;

  @Column({ type: 'varchar', length: 16 })
    kind!: ReminderKind;

  @Column({ name: 'source_account_id', type: 'int' })
    sourceAccountId!: number;

  // `0` for debts, never NULL: MySQL treats NULLs in a unique key as distinct.
  @Column({ name: 'source_bill_id', type: 'int' })
    sourceBillId!: number;

  @Column({ name: 'nominal_date', type: 'date' })
    nominalDate!: string;

  @Column({ name: 'bill_name', type: 'varchar', length: 255 })
    billName!: string;

  @Column({ name: 'account_name', type: 'varchar', length: 255 })
    accountName!: string;

  // Snapshot of the decimal amount in the currency's major units. MySQL returns four decimals
  // (e.g. `"99.9000"`), so readers re-format it by `currency`.
  @Column({ type: 'decimal', precision: 18, scale: 4, nullable: true })
    amount!: string | null;

  @Column({ type: 'char', length: 3 })
    currency!: string;

  @Column({ name: 'read_at', type: 'datetime', nullable: true })
    readAt!: Date | null;

  @CreateDateColumn({ name: 'created_at' })
    createdAt!: Date;
}
