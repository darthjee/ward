import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

/** Every lead window (days before the nominal date) a preference can have. */
export const REMINDER_LEAD_DAYS = [3, 7, 14] as const;

/** One of {@link REMINDER_LEAD_DAYS}. */
export type ReminderLeadDays = (typeof REMINDER_LEAD_DAYS)[number];

/**
 * A personal user's bill-reminder preference (see `docs/agents/specs/bill-reminders/model.md`).
 * Owns table `bank_reminder_preferences`, at most one row per user. `userId` is a logical
 * reference to `auth` (no FK). `lastSweptAt` is the sweep cursor and is never exposed.
 */
@Entity('bank_reminder_preferences')
export class ReminderPreference {
  @PrimaryGeneratedColumn()
    id!: number;

  @Column({ name: 'user_id', type: 'int' })
    userId!: number;

  @Column({ type: 'boolean', default: false })
    enabled!: boolean;

  @Column({ name: 'in_app_enabled', type: 'boolean', default: false })
    inAppEnabled!: boolean;

  @Column({ name: 'lead_days', type: 'int', default: 3 })
    leadDays!: ReminderLeadDays;

  @Column({ name: 'last_swept_at', type: 'datetime', nullable: true })
    lastSweptAt!: Date | null;

  @CreateDateColumn({ name: 'created_at' })
    createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
    updatedAt!: Date;
}
