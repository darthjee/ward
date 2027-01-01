import { Account } from '../../../../src/bank/entities/account.entity.js';
import { TransferOccurrence } from '../../../../src/bank/entities/transfer-occurrence.entity.js';
import type { TransferSchedule } from '../../../../src/bank/entities/transfer-schedule.entity.js';
import { buildAccount } from '../account.js';

// A fake transactional database for the sweep writer: each transaction works on a copy of the
// schedule and its occurrence rows, committed only when the work resolves.

export interface FakeDatabaseOptions {
  schedule: TransferSchedule | null;
  rows?: TransferOccurrence[];
  accounts?: Account[];
}

interface State {
  schedule: TransferSchedule | null;
  rows: TransferOccurrence[];
}

export interface Failures {
  /** Runs when the pair is written. */
  write?: () => void;
  /** Runs when the occurrence rows are first read. */
  read?: () => void;
  /** Runs once, before the transaction after a rolled back one. */
  afterRollback?: () => void;
}

interface Query {
  where: { id: number };
  lock?: { mode: string };
}

export function fakeSweepDatabase({ schedule, rows = [], accounts }: FakeDatabaseOptions) {
  const state: State = { schedule, rows: [...rows] };
  const owned = accounts ?? [buildAccount({ id: 9 }), buildAccount({ id: 3 })];
  const failures: Failures = {};
  const locks: string[] = [];

  const note = (name: string, { where, lock }: Query): void => {
    if (lock) locks.push(`${name}:${where.id}`);
  };

  const managerOf = (draft: State) => ({
    getRepository: (entity: unknown) => {
      if (entity === Account) {
        return {
          findOne: async (query: Query & { where: Partial<Account> }) => {
            note('account', query);
            return owned.find((account) => matches(account, query.where)) ?? null;
          },
        };
      }

      if (entity === TransferOccurrence) {
        return {
          find: async () => {
            failures.read?.();
            return draft.rows.map((row) => row);
          },
          findOne: async (query: Query) => {
            note('occurrence', query);
            return draft.rows.find((row) => row.id === query.where.id) ?? null;
          },
          findOneBy: async ({ periodKey }: { periodKey: string }) => draft.rows.find((row) => row.periodKey === periodKey) ?? null,
          create: (fields: object) => Object.assign(new TransferOccurrence(), fields),
          save: async (row: TransferOccurrence) => {
            if (!draft.rows.includes(row)) draft.rows.push(row);
            return row;
          },
        };
      }

      return {
        findOne: async (query: Query) => {
          note('schedule', query);
          return draft.schedule;
        },
        update: async (_criteria: object, changes: Partial<TransferSchedule>) => {
          Object.assign(draft.schedule as TransferSchedule, changes);
        },
      };
    },
  });

  const transaction = async <R>(work: (manager: unknown) => Promise<R>): Promise<R> => {
    const draft: State = {
      schedule: state.schedule && Object.assign(Object.create(Object.getPrototypeOf(state.schedule) as object), state.schedule),
      rows: state.rows.map((row) => Object.assign(new TransferOccurrence(), row)),
    };
    const result = await work(managerOf(draft));

    Object.assign(state, draft);
    return result;
  };

  const interleaved = async <R>(work: (manager: unknown) => Promise<R>): Promise<R> => {
    const pending = failures.afterRollback;

    failures.afterRollback = undefined;
    pending?.();

    return transaction(work);
  };

  return { state, failures, locks, transaction: interleaved };
}

// The owner filter uses `IsNull()` for the absent owner column.
function matches(account: Account, where: Partial<Record<keyof Account, unknown>>): boolean {
  return Object.entries(where).every(([key, value]) => {
    const actual = account[key as keyof Account];

    return typeof value === 'object' && value !== null ? actual === null : actual === value;
  });
}
