import { BadRequestException, Injectable } from '@nestjs/common';
import type { HistoryQueryDto } from './dto/history-query.dto.js';
import { resolveHistoryRange, type HistoryRange } from './history-range.js';
import { serializeEmptyHistory, serializeHistory, type HistoryResponse } from './history-response.js';
import { buildHistorySeries } from './history-series.js';
import { HistoryQuery } from './history.query.js';
import { modifiedDietz } from './modified-dietz.js';
import { ErrorCodes } from '../../core/http/error-codes.js';
import type { OwnerContext } from '../../core/owner/owner-context.js';
import { ownerNotFound } from '../../core/validation/parse-id.js';
import { AccountService } from '../accounts/account.service.js';
import type { Account } from '../entities/account.entity.js';
import { todayUtc } from '../ledger-date.js';
import { INVESTMENT_ACCOUNT_TYPE } from '../transactions/transaction-classification.js';

/**
 * The derived history and returns of an investment account (lazy `BankModule`). Nothing is
 * stored: every read computes them from the account's transactions, archived accounts included.
 */
@Injectable()
export class HistoryService {
  private readonly accounts: AccountService;
  private readonly query: HistoryQuery;

  /**
   * @param {AccountService} accounts - Owner-scoped account lookups.
   * @param {HistoryQuery} query - The history reads.
   */
  constructor(accounts: AccountService, query: HistoryQuery) {
    this.accounts = accounts;
    this.query = query;
  }

  /**
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} accountId - The account id.
   * @param {HistoryQueryDto} dates - The validated `from` / `to`.
   * @returns {Promise<HistoryResponse>} The history of the effective range.
   * @throws {NotFoundException} The uniform 404 when not owned by `owner` or not an investment.
   * @throws {BadRequestException} 400 `VALIDATION_FAILED` for a reversed range.
   */
  async find(owner: OwnerContext, accountId: number, dates: HistoryQueryDto): Promise<HistoryResponse> {
    const account = await this.#findInvestment(owner, accountId);
    const range = await this.#resolveRange(account, dates);

    if (range.kind === 'reversed') {
      throw new BadRequestException({ code: ErrorCodes.VALIDATION_FAILED, message: 'from must not be after to' });
    }

    if (range.kind === 'empty') {
      return serializeEmptyHistory(account.currency, modifiedDietz(null));
    }

    const { from, to } = range;
    const totals = await this.query.dateTotals(account.id, account.openingDate, to);
    const series = buildHistorySeries({ openingBalance: account.openingBalance, from, to, totals });

    return serializeHistory(account.currency, { from, to, series, result: modifiedDietz({ ...series, from, to }) });
  }

  // Every account type has a ledger, so the type check is explicit.
  async #findInvestment(owner: OwnerContext, accountId: number): Promise<Account> {
    const account = await this.accounts.findOwned(owner, accountId);

    if (account.type !== INVESTMENT_ACCOUNT_TYPE) {
      throw ownerNotFound();
    }

    return account;
  }

  // The latest transaction date only matters to the default `to`.
  async #resolveRange(account: Account, { from, to }: HistoryQueryDto): Promise<HistoryRange> {
    const latestDate = to === undefined ? await this.query.latestDate(account.id) : null;

    return resolveHistoryRange({
      from,
      to,
      openingDate: account.openingDate,
      latestDate,
      today: todayUtc(new Date()),
    });
  }
}
