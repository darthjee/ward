import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

/** The occurrence kinds reminders cover (`credit_card` is excluded). */
export const REMINDER_KINDS = ['debt', 'provider_bill', 'bill'] as const;

/** One of {@link REMINDER_KINDS}. */
export type ReminderKind = (typeof REMINDER_KINDS)[number];

/** The state of a delivery row. */
export type ReminderDeliveryStatus = 'sending' | 'sent' | 'failed';

/** Why a delivery failed. */
export type ReminderDeliveryError = 'recipient_unavailable' | 'mail_failed' | 'lease_expired';

/**
 * One occurrence that reminders tried to send (see
 * `docs/agents/specs/bill-reminders/model.md`). Owns table `bank_reminder_deliveries`. Every id
 * is a logical reference (no FK). The occurrence identity is `userId`, `kind`,
 * `sourceAccountId`, `sourceBillId` and `nominalDate`; `leadDays` is a snapshot.
 */
@Entity('bank_reminder_deliveries')
export class ReminderDelivery {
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

  @Column({ name: 'lead_days', type: 'int' })
    leadDays!: number;

  @Column({ type: 'varchar', length: 16 })
    status!: ReminderDeliveryStatus;

  @Column({ name: 'attempt_count', type: 'int' })
    attemptCount!: number;

  @Column({ name: 'sending_started_at', type: 'datetime', nullable: true })
    sendingStartedAt!: Date | null;

  @Column({ name: 'sent_at', type: 'datetime', nullable: true })
    sentAt!: Date | null;

  @Column({ name: 'failed_at', type: 'datetime', nullable: true })
    failedAt!: Date | null;

  @Column({ name: 'last_error_code', type: 'varchar', length: 32, nullable: true })
    lastErrorCode!: ReminderDeliveryError | null;

  @CreateDateColumn({ name: 'created_at' })
    createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
    updatedAt!: Date;
}
