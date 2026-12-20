import type { DataSource } from 'typeorm';
import { columnInfo, indexNames } from '../../support/database/integration/schema-inspection.js';
import { ACCOUNTS, insertAccount } from '../../support/database/integration/bank-seed.js';
import { useMigratedDataSource } from '../../support/database/integration/migrated-data-source.js';

describe('bank schema (MySQL)', () => {
  const dataSource = useMigratedDataSource();
  let ds: DataSource;

  beforeAll(() => {
    ds = dataSource();
  });

  describe('bank_accounts', () => {
    it('creates the BIGINT opening balance and the generated name key', async () => {
      expect(await columnInfo(ds, ACCOUNTS, 'opening_balance')).toMatchObject({ type: 'bigint', nullable: false, default: '0' });
      expect(await columnInfo(ds, ACCOUNTS, 'active_name_key')).toMatchObject({ type: 'varchar(255)', nullable: true });
    });

    it('creates the two per-owner unique indexes', async () => {
      expect(await indexNames(ds, ACCOUNTS)).toEqual([
        'idx_bank_accounts_organization_id_active_name_key',
        'idx_bank_accounts_user_id_active_name_key',
        'PRIMARY',
      ]);
    });

    it('rejects a row with both owners', async () => {
      await expect(insertAccount(ds, { userId: 1, organizationId: 2 }, 'Both')).rejects.toThrow(
        /bank_accounts_exactly_one_owner/,
      );
    });

    it('rejects a row with neither owner', async () => {
      await expect(insertAccount(ds, {}, 'Neither')).rejects.toThrow(/bank_accounts_exactly_one_owner/);
    });

    it('rejects a case-insensitive active-name clash within one user', async () => {
      await insertAccount(ds, { userId: 1 }, 'Nubank');

      await expect(insertAccount(ds, { userId: 1 }, 'NUBANK')).rejects.toThrow(/Duplicate entry/);
    });

    it('rejects a case-insensitive active-name clash within one organization', async () => {
      await insertAccount(ds, { organizationId: 7 }, 'Nubank');

      await expect(insertAccount(ds, { organizationId: 7 }, 'nubank')).rejects.toThrow(/Duplicate entry/);
    });

    it('allows the same name for a user and an organization, and in two organizations', async () => {
      await insertAccount(ds, { userId: 1 }, 'Nubank');

      await expect(insertAccount(ds, { organizationId: 1 }, 'Nubank')).resolves.toBeGreaterThan(0);
      await expect(insertAccount(ds, { organizationId: 2 }, 'Nubank')).resolves.toBeGreaterThan(0);
      await expect(insertAccount(ds, { userId: 2 }, 'Nubank')).resolves.toBeGreaterThan(0);
    });

    it('never clashes with an archived name', async () => {
      await insertAccount(ds, { userId: 1 }, 'Nubank', true);
      await insertAccount(ds, { userId: 1 }, 'Nubank', true);

      await expect(insertAccount(ds, { userId: 1 }, 'nubank')).resolves.toBeGreaterThan(0);
    });

    it('rejects archiving being undone onto an active name', async () => {
      const archived = await insertAccount(ds, { userId: 1 }, 'Nubank', true);
      await insertAccount(ds, { userId: 1 }, 'NuBank');

      await expect(ds.query(`UPDATE ${ACCOUNTS} SET archived_at = NULL WHERE id = ?`, [archived])).rejects.toThrow(
        /Duplicate entry/,
      );
    });

    it('does not treat accented and unaccented names as a clash', async () => {
      await insertAccount(ds, { userId: 1 }, 'Itaú');

      await expect(insertAccount(ds, { userId: 1 }, 'Itau')).resolves.toBeGreaterThan(0);
      await expect(insertAccount(ds, { userId: 1 }, 'ITAÚ')).rejects.toThrow(/Duplicate entry/);
    });
  });
});
