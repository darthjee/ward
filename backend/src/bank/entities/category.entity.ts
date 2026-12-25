import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

/** Every kind a category can have. */
export const CATEGORY_KINDS = ['income', 'expense'] as const;

/** Whether a category classifies money coming in or going out. */
export type CategoryKind = (typeof CATEGORY_KINDS)[number];

/**
 * A transaction category (see `docs/agents/modules/bank/categories.md`). Owns table
 * `bank_categories`. Exactly one of `userId` / `organizationId` is set (DB check); both are
 * logical references to `auth` (no FK) and their property names are relied on by
 * `ownerWhere()`. Neither is ever returned in a response. The generated `active_name_key`
 * column (per-owner, case-insensitive name uniqueness among active categories) is deliberately
 * not mapped, so TypeORM never writes to it.
 */
@Entity('bank_categories')
export class Category {
  @PrimaryGeneratedColumn()
    id!: number;

  @Column({ name: 'user_id', type: 'int', nullable: true })
    userId!: number | null;

  @Column({ name: 'organization_id', type: 'int', nullable: true })
    organizationId!: number | null;

  @Column({ type: 'varchar', length: 255 })
    name!: string;

  @Column({ type: 'varchar', length: 16 })
    kind!: CategoryKind;

  @Column({ name: 'archived_at', type: 'datetime', nullable: true })
    archivedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at' })
    createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
    updatedAt!: Date;
}
