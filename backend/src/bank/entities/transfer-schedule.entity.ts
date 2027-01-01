import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { bigintTransformer } from './bigint.transformer.js';

/** How often a transfer schedule generates a pair. Fixed at creation. */
export type TransferFrequency = 'monthly' | 'yearly';

/** The lifecycle state of a transfer schedule. */
export type TransferScheduleStatus = 'active' | 'paused' | 'stopped';

/**
 * A recurring transfer between two accounts of one owner (see
 * `docs/agents/specs/recurring-transfers/model.md`). Owns table
 * `bank_transfer_schedules`. It never stores an owner: it inherits it through its source
 * account. Both account columns are real FKs (`ON DELETE CASCADE`), declared in the migration.
 * `eligibleFrom` and `lastSweptOn` are server-managed and never exposed.
 */
@Entity('bank_transfer_schedules')
export class TransferSchedule {
  @PrimaryGeneratedColumn()
    id!: number;

  @Column({ name: 'source_account_id', type: 'int' })
    sourceAccountId!: number;

  @Column({ name: 'destination_account_id', type: 'int' })
    destinationAccountId!: number;

  /** Positive integer minor units of `currency`. */
  @Column({ type: 'bigint', transformer: bigintTransformer })
    amount!: bigint;

  /** The currency of both accounts when the amount was last saved. */
  @Column({ type: 'char', length: 3 })
    currency!: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
    description!: string | null;

  @Column({ type: 'text', nullable: true })
    notes!: string | null;

  @Column({ type: 'varchar', length: 16 })
    frequency!: TransferFrequency;

  @Column({ name: 'due_day', type: 'tinyint' })
    dueDay!: number;

  /** 1 to 12 for `yearly`, `null` for `monthly`. */
  @Column({ name: 'due_month', type: 'tinyint', nullable: true })
    dueMonth!: number | null;

  /** `YYYY-MM-DD`. */
  @Column({ name: 'starts_on', type: 'date' })
    startsOn!: string;

  /** `YYYY-MM-DD`, not before `startsOn`. */
  @Column({ name: 'ends_on', type: 'date', nullable: true })
    endsOn!: string | null;

  /** `YYYY-MM-DD`, the floor of nominal dates. */
  @Column({ name: 'eligible_from', type: 'date' })
    eligibleFrom!: string;

  @Column({ type: 'varchar', length: 16 })
    status!: TransferScheduleStatus;

  /** `YYYY-MM-DD`, the sweep cursor. */
  @Column({ name: 'last_swept_on', type: 'date', nullable: true })
    lastSweptOn!: string | null;

  @CreateDateColumn({ name: 'created_at' })
    createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
    updatedAt!: Date;
}
