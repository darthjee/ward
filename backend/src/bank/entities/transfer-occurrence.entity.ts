import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

/** The recorded outcome of an occurrence. */
export type TransferOccurrenceState = 'generated' | 'skipped' | 'suppressed' | 'failed';

/** Why an occurrence was `suppressed` or `failed`. */
export type TransferOccurrenceReason = 'account_archived' | 'account_unavailable' | 'currency_mismatch' | 'write_failed';

/**
 * One nominal date of a transfer schedule that reached a recorded outcome (see
 * `docs/agents/specs/recurring-transfers/model.md`). Owns table `bank_transfer_occurrences`.
 * Unique per schedule by nominal date and by period. `scheduleId` (`ON DELETE CASCADE`) and
 * `transferId` (`ON DELETE SET NULL`, unique) are real FKs, declared in the migration.
 */
@Entity('bank_transfer_occurrences')
export class TransferOccurrence {
  @PrimaryGeneratedColumn()
    id!: number;

  @Column({ name: 'schedule_id', type: 'int' })
    scheduleId!: number;

  /** `YYYY-MM-DD`, identifies the occurrence. */
  @Column({ name: 'nominal_date', type: 'date' })
    nominalDate!: string;

  /** `YYYY-MM` (monthly) or `YYYY` (yearly), from the nominal date. */
  @Column({ name: 'period_key', type: 'varchar', length: 7 })
    periodKey!: string;

  /** `YYYY-MM-DD`, the date the pair is dated on. */
  @Column({ name: 'effective_date', type: 'date' })
    effectiveDate!: string;

  @Column({ type: 'varchar', length: 16 })
    state!: TransferOccurrenceState;

  @Column({ type: 'varchar', length: 32, nullable: true })
    reason!: TransferOccurrenceReason | null;

  /** Failed attempts; `0` unless the row was ever `failed`. */
  @Column({ name: 'attempt_count', type: 'int', default: 0 })
    attemptCount!: number;

  /** `YYYY-MM-DD` (UTC) of the last failed attempt. */
  @Column({ name: 'failed_on', type: 'date', nullable: true })
    failedOn!: string | null;

  @Column({ name: 'transfer_id', type: 'int', nullable: true })
    transferId!: number | null;

  @CreateDateColumn({ name: 'created_at' })
    createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
    updatedAt!: Date;
}
