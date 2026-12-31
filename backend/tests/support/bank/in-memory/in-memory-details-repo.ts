import { matches, type Where } from './in-memory-where.js';

export type DetailsRow = { accountId: number; createdAt: Date; updatedAt: Date };

// A 1:1 details table (`bank_debt_details`, `bank_investment_details`, `bank_provider_expense_details`,
// `bank_credit_card_details`) is keyed by `account_id`
// (no `id`): `save()` upserts on it. `find()` counts its calls so specs can assert there is no N+1.
export function createInMemoryDetailsRepo<T extends DetailsRow>(entity: new () => T) {
  const rows: T[] = [];
  const copy = (row: Partial<T>): T => Object.assign(new entity(), row);

  return {
    rows,
    findCalls: 0,
    async find({ where = {} }: { where?: Where } = {}): Promise<T[]> {
      this.findCalls += 1;
      return rows.filter((row) => matches(row, where)).map(copy);
    },
    save: async (entityToSave: Partial<T>): Promise<T> => {
      const now = new Date();
      const index = rows.findIndex((row) => row.accountId === entityToSave.accountId);
      const candidate = copy({ ...(index === -1 ? { createdAt: now } : rows[index]), ...entityToSave, updatedAt: now });

      if (index === -1) {
        rows.push(candidate);
      } else {
        rows[index] = candidate;
      }

      return copy(candidate);
    },
  };
}

export type InMemoryDetailsRepo<T extends DetailsRow> = ReturnType<typeof createInMemoryDetailsRepo<T>>;
