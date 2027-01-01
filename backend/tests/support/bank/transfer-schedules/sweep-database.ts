import type { DataSource } from 'typeorm';
import { dueDay } from './sweep-due.js';
import { Account } from '../../../../src/bank/entities/account.entity.js';
import { Transaction } from '../../../../src/bank/entities/transaction.entity.js';
import { TransferOccurrence } from '../../../../src/bank/entities/transfer-occurrence.entity.js';
import { TransferSchedule } from '../../../../src/bank/entities/transfer-schedule.entity.js';
import { Transfer } from '../../../../src/bank/entities/transfer.entity.js';
import { ScheduleSweepWriter } from '../../../../src/bank/transfer-schedules/schedule-sweep.writer.js';
import { TransferOccurrenceQuery } from '../../../../src/bank/transfer-schedules/transfer-occurrence.query.js';
import { TransferOccurrenceService } from '../../../../src/bank/transfer-schedules/transfer-occurrence.service.js';
import { TransferScheduleLifecycleService } from '../../../../src/bank/transfer-schedules/transfer-schedule-lifecycle.service.js';
import { TransferScheduleSweepService } from '../../../../src/bank/transfer-schedules/transfer-schedule-sweep.service.js';
import { TransferSchedulePresenter } from '../../../../src/bank/transfer-schedules/transfer-schedule.presenter.js';
import { TransferScheduleQuery } from '../../../../src/bank/transfer-schedules/transfer-schedule.query.js';
import { TransferWriter } from '../../../../src/bank/transfers/transfer.writer.js';
import { insertAccount, type Owner } from '../../database/integration/bank-seed.js';

/**
 * The sweep and the schedule services over real MySQL repositories, with a fake logger.
 * @param {DataSource} ds - The test data source.
 * @returns {object} The repositories, services and seeding helpers.
 */
export function sweepDatabase(ds: DataSource) {
  const schedules = ds.getRepository(TransferSchedule);
  const occurrences = ds.getRepository(TransferOccurrence);
  const accounts = ds.getRepository(Account);
  const transactions = ds.getRepository(Transaction);
  const transfers = ds.getRepository(Transfer);
  const logger = { error: jest.fn() };
  const transferWriter = new TransferWriter(transfers);
  const writer = new ScheduleSweepWriter(schedules, transferWriter, logger as never);
  const query = new TransferScheduleQuery(schedules, occurrences, accounts);
  const lifecycle = new TransferScheduleLifecycleService(schedules, new TransferSchedulePresenter(query), query);
  const skips = new TransferOccurrenceService(schedules, query, new TransferOccurrenceQuery(occurrences));

  const service = (clock: () => Date = () => new Date()) => new TransferScheduleSweepService(schedules, writer, clock);
  const sweep = async () => (await service().sweep()).counts;

  /** Seeds a source and a destination account of one owner. */
  const seedPair = async (owner: Owner = { userId: 1 }) => {
    const suffix = Math.random();

    return {
      source: await insertAccount(ds, owner, `Source ${suffix}`),
      destination: await insertAccount(ds, owner, `Destination ${suffix}`),
    };
  };

  /** Seeds an active monthly schedule with an occurrence due today. */
  const seedSchedule = async (
    pair: { source: number; destination: number },
    fields: Partial<TransferSchedule> = {},
  ): Promise<TransferSchedule> => schedules.save(schedules.create({
    sourceAccountId: pair.source,
    destinationAccountId: pair.destination,
    amount: 15000n,
    currency: 'BRL',
    description: null,
    notes: null,
    frequency: 'monthly',
    dueDay: dueDay(),
    dueMonth: null,
    startsOn: '2000-01-01',
    endsOn: null,
    eligibleFrom: '2000-01-01',
    status: 'active',
    lastSweptOn: null,
    ...fields,
  }));

  const seed = async (fields: Partial<TransferSchedule> = {}, owner?: Owner) => {
    const pair = await seedPair(owner);

    return { ...pair, schedule: await seedSchedule(pair, fields) };
  };

  /** What the ledger holds: transfer rows, transaction rows and occurrence rows. */
  const ledger = async (): Promise<[number, number, number]> =>
    [await transfers.count(), await transactions.count(), await occurrences.count()];
  const rows = () => occurrences.find({ order: { id: 'ASC' } });
  const scheduleOf = (id: number) => schedules.findOneByOrFail({ id });
  /** Clears the sweep mark, as an edit or the next day would. */
  const unmark = async (id: number): Promise<void> => {
    await schedules.update({ id }, { lastSweptOn: null });
  };

  return {
    ds, schedules, occurrences, accounts, transactions, transfers, logger, transferWriter, lifecycle, skips,
    service, sweep, seedPair, seedSchedule, seed, ledger, rows, scheduleOf, unmark,
  };
}

export type SweepDatabase = ReturnType<typeof sweepDatabase>;
