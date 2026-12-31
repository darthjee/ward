import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { undoPayment } from './bill-payment-undo.js';
import { BillPaymentWriter, type PaymentTarget } from './bill-payment.writer.js';
import { BillSourceResolver } from './bill-source.resolver.js';
import { BillService } from './bill.service.js';
import { CardStatementBalancesQuery } from './card-statement-balances.query.js';
import { payableSource } from './payable-source.js';
import { billInput, buildOccurrence, derivedInput, type OccurrenceInput, type OccurrenceResponse } from '../occurrence-response.js';
import type { PayOccurrenceDto } from './dto/pay-occurrence.dto.js';
import { PayingAccountResolver } from '../accounts/paying-account.resolver.js';
import { Account } from '../entities/account.entity.js';
import type { BillPayment } from '../entities/bill-payment.entity.js';
import { isIsoDate, todayUtc } from '../ledger-date.js';
import { shiftWeekend } from '../occurrence-generator.js';
import { paymentCommand } from './payment-body.js';
import type { OwnerContext } from '../../core/owner/owner-context.js';
import { accountRefsById } from '../accounts/account-refs.js';

/**
 * Pay, skip and undo of debt occurrences, card statements and one-off bills (lazy `BankModule`, see
 * `docs/agents/modules/bank/bills.md`, *Paying, skipping and undoing*). Recurring
 * provider bills are paid per bill by `ProviderBillPaymentService`. Path ids answer the
 * uniform 404; body account ids the generic 422; the writes are atomic (see
 * {@link BillPaymentWriter}).
 *
 * Undo checks, in order (decided in #56):
 *
 * | # | Check                                                        | Answer |
 * |---|--------------------------------------------------------------|--------|
 * | 1 | `:accountId` not an owned debt or card (`:id` not an owned bill of an active provider) | 404 |
 * | 2 | `:dueDate` not a `YYYY-MM-DD` date                           | 404 |
 * | 3 | no payment row for the occurrence                            | 404 |
 * | 4 | a skip whose source account is archived                      | 404 |
 * | 5 | a payment whose source account is archived                   | 409 |
 * | 6 | a payment whose paying account is archived                   | 409 |
 *
 * Undo does not require the date to still be on the schedule, so an
 * off-schedule payment can still be undone; pay always requires it.
 */
@Injectable()
export class BillPaymentService {
  private readonly accountRepository: Repository<Account>;
  private readonly sources: BillSourceResolver;
  private readonly bills: BillService;
  private readonly payingAccounts: PayingAccountResolver;
  private readonly writer: BillPaymentWriter;
  private readonly balances: CardStatementBalancesQuery;

  /**
   * @param {Repository<Account>} accountRepository - The account repository.
   * @param {BillSourceResolver} sources - Resolves path bill sources.
   * @param {BillService} bills - Owner-scoped one-off bill lookups.
   * @param {PayingAccountResolver} payingAccounts - Resolves body paying accounts.
   * @param {BillPaymentWriter} writer - The atomic payment writes.
   * @param {CardStatementBalancesQuery} balances - Prices a card statement.
   */
  constructor(
    @InjectRepository(Account) accountRepository: Repository<Account>,
      sources: BillSourceResolver,
      bills: BillService,
      payingAccounts: PayingAccountResolver,
      writer: BillPaymentWriter,
      balances: CardStatementBalancesQuery,
  ) {
    this.accountRepository = accountRepository;
    this.sources = sources;
    this.bills = bills;
    this.payingAccounts = payingAccounts;
    this.writer = writer;
    this.balances = balances;
  }

  /**
   * Pays or skips a derived occurrence.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} accountId - The debt or card account.
   * @param {string} dueDate - The raw nominal due date.
   * @param {PayOccurrenceDto} dto - The validated body.
   * @returns {Promise<OccurrenceResponse>} The updated occurrence.
   * @throws {NotFoundException} 404 for a foreign, non-debt, non-card account, or a date that is not a payable occurrence.
   * @throws {ConflictException} 409 when already paid or skipped.
   */
  async payOccurrence(owner: OwnerContext, accountId: number, dueDate: string, dto: PayOccurrenceDto): Promise<OccurrenceResponse> {
    const resolved = await this.sources.resolve(owner, accountId);
    const source = await payableSource(resolved, dueDate, { writer: this.writer, balances: this.balances });

    const { account } = source;
    const target = {
      sourceAccountId: account.id,
      billId: null,
      providerBillId: null,
      nominal: dueDate,
      label: account.name,
      currency: account.currency,
    };
    const payment = await this.#record(owner, target, dto, source.kind);

    return this.#respond(derivedInput(source, { nominal: dueDate, effective: shiftWeekend(dueDate) }, payment));
  }

  /**
   * Pays or skips a one-off bill.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} id - The bill id.
   * @param {PayOccurrenceDto} dto - The validated body.
   * @returns {Promise<OccurrenceResponse>} The updated occurrence.
   * @throws {NotFoundException} 404 for a foreign bill or an archived provider.
   * @throws {ConflictException} 409 when already paid or skipped.
   */
  async payBill(owner: OwnerContext, id: number, dto: PayOccurrenceDto): Promise<OccurrenceResponse> {
    const { bill, provider } = await this.bills.findOwned(owner, id);
    const target = { sourceAccountId: provider.id, billId: bill.id, providerBillId: null, nominal: bill.dueDate as string, label: bill.description, currency: provider.currency };
    const payment = await this.#record(owner, target, dto, 'bill');
    const refs = await accountRefsById([bill.payingAccountId, payment.payingAccountId], this.accountRepository.manager);

    return buildOccurrence(billInput(bill, provider, payment, refs), refs, todayUtc(new Date())).response;
  }

  /**
   * Undoes the payment or skip of a derived occurrence (see the checks table).
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} accountId - The debt or card account.
   * @param {string} dueDate - The raw nominal due date.
   * @returns {Promise<void>}
   * @throws {NotFoundException} 404 (checks 1–4).
   * @throws {ConflictException} 409 on an archived account (checks 5–6).
   */
  async undoOccurrence(owner: OwnerContext, accountId: number, dueDate: string): Promise<void> {
    const { account } = await this.sources.resolve(owner, accountId);

    const payment = isIsoDate(dueDate)
      ? await this.writer.find({ sourceAccountId: account.id, billId: null, providerBillId: null, nominal: dueDate })
      : null;

    await undoPayment(this.writer, this.accountRepository, account, payment);
  }

  /**
   * Undoes the payment or skip of a one-off bill (see the checks table).
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} id - The bill id.
   * @returns {Promise<void>}
   * @throws {NotFoundException} 404 (checks 1 and 3).
   * @throws {ConflictException} 409 when the paying account is archived (check 6).
   */
  async undoBill(owner: OwnerContext, id: number): Promise<void> {
    const { bill, provider } = await this.bills.findOwned(owner, id);

    await undoPayment(this.writer, this.accountRepository, provider, await this.writer.find({ sourceAccountId: provider.id, billId: bill.id, providerBillId: null, nominal: bill.dueDate as string }));
  }

  async #record(
    owner: OwnerContext,
    target: PaymentTarget,
    dto: PayOccurrenceDto,
    kind: OccurrenceInput['kind'],
  ): Promise<BillPayment> {
    const command = paymentCommand(dto, kind, target.currency);

    // Pre-checked here for the public order (404, 400, 422, then 409), and
    // re-checked under a lock inside the writer's transaction.
    if (command.status === 'paid') {
      await this.payingAccounts.resolve(owner, command.payingAccountId, target.currency);
    }

    return this.writer.record(owner, target, command);
  }

  async #respond(input: OccurrenceInput): Promise<OccurrenceResponse> {
    const refs = await accountRefsById([input.payment?.payingAccountId ?? null], this.accountRepository.manager);

    return buildOccurrence(input, refs, todayUtc(new Date())).response;
  }
}
