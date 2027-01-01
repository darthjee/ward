import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { bigintTransformer } from './bigint.transformer.js';
import type { TransactionClassification } from '../transactions/transaction-classification.js';

/**
 * A ledger entry of an {@link import('./account.entity.js').Account}. Owns
 * table `bank_transactions`. It never stores an owner: it inherits it through
 * its account. `accountId` is a real FK (`ON DELETE RESTRICT`), declared in
 * the migration only.
 */
@Entity('bank_transactions')
export class Transaction {
  @PrimaryGeneratedColumn()
    id!: number;

  @Column({ name: 'account_id', type: 'int' })
    accountId!: number;

  /** `YYYY-MM-DD`; never after UTC today + 1 day. */
  @Column({ type: 'date' })
    date!: string;

  /** Signed integer minor units of the account's currency; never zero. */
  @Column({ type: 'bigint', transformer: bigintTransformer })
    amount!: bigint;

  @Column({ type: 'varchar', length: 255 })
    description!: string;

  @Column({ type: 'text', nullable: true })
    notes!: string | null;

  /** Free-text payee; `null` when unset. */
  @Column({ type: 'varchar', length: 255, nullable: true })
    counterparty!: string | null;

  /**
   * Accountant hand-off mark of a provider-expense charge or refund: set only by Mark as sent,
   * cleared by Mark as unsent (or by a PATCH that flips the amount's sign, or leaves the row
   * neither a charge nor a refund). `null` when unsent.
   */
  @Column({ name: 'sent_to_accountant_at', type: 'datetime', nullable: true })
    sentToAccountantAt!: Date | null;

  /** The statement this transaction is ticked on; `null` when it is on none. A logical link (FK `ON DELETE SET NULL`). */
  @Column({ name: 'reconciliation_id', type: 'int', nullable: true })
    reconciliationId!: number | null;

  /** Nullable FK to `bank_transfers` (`ON DELETE RESTRICT`, declared in the migration only); set only by the transfer route. */
  @Column({ name: 'transfer_id', type: 'int', nullable: true })
    transferId!: number | null;

  /** Nullable FK to `bank_categories` (`ON DELETE RESTRICT`, declared in the migration only); `null` when uncategorised. */
  @Column({ name: 'category_id', type: 'int', nullable: true })
    categoryId!: number | null;

  /** Movement classification of an investment row; `null` on other accounts (and reads as `other` on investment ones). */
  @Column({ type: 'varchar', length: 16, nullable: true })
    classification!: TransactionClassification | null;

  @CreateDateColumn({ name: 'created_at' })
    createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
    updatedAt!: Date;
}
