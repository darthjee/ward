import type { DataSource } from 'typeorm';
import { createTestDataSource, resetDatabase } from '../test-data-source.js';

/**
 * Registers the standard migrated-database lifecycle on the enclosing `describe`: one data source
 * per file (`beforeAll`), a wiped and fully migrated schema before every test (`beforeEach`), and
 * the connection closed at the end (`afterAll`).
 *
 * Call it first inside the `describe`, so any extra `beforeAll` wiring registered after it runs
 * once the data source exists. The data source is only created when `beforeAll` runs, so call the
 * returned getter inside hooks and tests, never at describe time.
 *
 * @returns a getter for the current, initialized test data source.
 */
export function useMigratedDataSource(): () => DataSource {
  let ds: DataSource;

  beforeAll(async () => {
    ds = await createTestDataSource();
  });

  beforeEach(async () => {
    await resetDatabase(ds);
    await ds.runMigrations();
  });

  afterAll(async () => {
    await ds.destroy();
  });

  return () => ds;
}
