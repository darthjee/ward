import { Column, CreateDateColumn, Entity, JoinColumn, OneToOne, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import { Account } from './account.entity.js';

/**
 * The card-specific details of an {@link Account} of type `credit_card`.
 * Owns table `bank_credit_card_details`, 1:1 with `bank_accounts`:
 * `accountId` is both the primary key and a real FK (`ON DELETE CASCADE`).
 * It never stores an owner: it inherits it through its account.
 */
@Entity('bank_credit_card_details')
export class CreditCardDetails {
  @PrimaryColumn({ name: 'account_id', type: 'int' })
    accountId!: number;

  @OneToOne(() => Account, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'account_id' })
    account?: Account;

  /** Day of the month the statement closes; `null` together with `dueDay`. */
  @Column({ name: 'closing_day', type: 'tinyint', nullable: true })
    closingDay!: number | null;

  /** Day of the month the statement is due; `null` together with `closingDay`. */
  @Column({ name: 'due_day', type: 'tinyint', nullable: true })
    dueDay!: number | null;

  /** `YYYY-MM-DD`; the first statement occurrence is the first due date on or after it. */
  @Column({ name: 'bills_from', type: 'date', nullable: true })
    billsFrom!: string | null;

  /** When `false`, the account never produces bill occurrences. */
  @Column({ name: 'show_in_calendar', type: 'boolean', default: true })
    showInCalendar!: boolean;

  /** Default paying account of its statements (a real FK, `ON DELETE SET NULL`). */
  @Column({ name: 'paying_account_id', type: 'int', nullable: true })
    payingAccountId!: number | null;

  @CreateDateColumn({ name: 'created_at' })
    createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
    updatedAt!: Date;
}
