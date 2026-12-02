import { CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

/**
 * Links two transactions of the same owner as one transfer. Owns table `bank_transfers`. It never
 * stores an owner: it inherits it through its transactions, whose rows link to it through
 * `bank_transactions.transfer_id` (a real FK, `ON DELETE RESTRICT`, declared in the migration only).
 */
@Entity('bank_transfers')
export class Transfer {
  @PrimaryGeneratedColumn()
    id!: number;

  @CreateDateColumn({ name: 'created_at' })
    createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
    updatedAt!: Date;
}
