import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AccountTypeRegistry } from '../account-types/account-type.registry.js';
import { accountArchived } from '../accounts/account-conflicts.js';
import { AccountService } from '../accounts/account.service.js';
import { parseAmountInput } from '../amount-input.js';
import { billPaymentTransaction } from '../bills/bill-conflicts.js';
import { mapMissingCategory } from '../categories/category-conflicts.js';
import { CategoryService } from '../categories/category.service.js';
import { buildPagination, LEDGER_PER_PAGE } from '../pagination.js';
import { BillLinkQuery } from './bill-link.query.js';
import type { CreateTransactionDto } from './dto/create-transaction.dto.js';
import type { UpdateTransactionDto } from './dto/update-transaction.dto.js';
import { LedgerQuery, type LedgerFilter } from './ledger.query.js';
import { PaymentGeneratedQuery } from './payment-generated.query.js';
import { assertMayEdit } from './transaction-edit-rules.js';
import {
  serializeLedger,
  serializeTransaction,
  type LedgerResponse,
  type TransactionResponse,
} from './transaction-response.js';
import { TransactionWriter, type TransactionEdit } from './transaction.writer.js';
import type { OwnerContext } from '../../core/owner/owner-context.js';
import { ownerNotFound } from '../../core/validation/parse-id.js';
import type { Account } from '../entities/account.entity.js';
import { Transaction } from '../entities/transaction.entity.js';
import { transferDirectionFixed, transferZeroAmount } from '../transfers/transfer-conflicts.js';
import { TransferCounterpartQuery } from '../transfers/transfer-counterpart.query.js';
import { TransferPairWriter } from '../transfers/transfer-pair.writer.js';

const AMOUNT_RULES = { nonZero: true };

/**
 * Transactions and the paginated ledger of an account (lazy `BankModule`).
 * Every method first resolves the account through the owner-scoped
 * `AccountService.findOwned`, then the transaction by `{ id, accountId }`, so
 * an account of another owner or context, a transaction of another account
 * and an unknown id all answer the same uniform 404. Transactions of an
 * archived account are read-only (409). The locked PATCH and DELETE (reconciliation locks,
 * payment-generated 403) live in {@link TransactionWriter}; a PATCH of a linked transfer row goes
 * to {@link TransferPairWriter} once its amount rules have passed.
 */
@Injectable()
export class TransactionService {
  private readonly transactionRepository: Repository<Transaction>;
  private readonly accounts: AccountService;
  private readonly registry: AccountTypeRegistry;
  private readonly ledgerQuery: LedgerQuery;
  private readonly writer: TransactionWriter;
  private readonly counterpartQuery: TransferCounterpartQuery;
  private readonly pairWriter: TransferPairWriter;
  private readonly paymentGenerated: PaymentGeneratedQuery;
  private readonly categories: CategoryService;
  private readonly billLinks: BillLinkQuery;

  /**
   * @param {Repository<Transaction>} transactionRepository - The transaction repository.
   * @param {AccountService} accounts - Owner-scoped account lookups.
   * @param {AccountTypeRegistry} registry - The account type handlers.
   * @param {LedgerQuery} ledgerQuery - The ledger SQL.
   * @param {TransactionWriter} writer - The locked PATCH and DELETE.
   * @param {TransferCounterpartQuery} counterpartQuery - The batched transfer counterpart lookup.
   * @param {TransferPairWriter} pairWriter - The locked writes of linked transfer rows.
   * @param {PaymentGeneratedQuery} paymentGenerated - The owner-scoped payment-generated lookup (pre-checks).
   * @param {CategoryService} categories - The owner-scoped category check.
   * @param {BillLinkQuery} billLinks - The batched bill link lookup of a ledger page.
   */
  constructor(
    @InjectRepository(Transaction) transactionRepository: Repository<Transaction>,
      accounts: AccountService,
      registry: AccountTypeRegistry,
      ledgerQuery: LedgerQuery,
      writer: TransactionWriter,
      counterpartQuery: TransferCounterpartQuery,
      pairWriter: TransferPairWriter,
      paymentGenerated: PaymentGeneratedQuery,
      categories: CategoryService,
      billLinks: BillLinkQuery,
  ) {
    this.transactionRepository = transactionRepository;
    this.accounts = accounts;
    this.registry = registry;
    this.ledgerQuery = ledgerQuery;
    this.writer = writer;
    this.counterpartQuery = counterpartQuery;
    this.pairWriter = pairWriter;
    this.paymentGenerated = paymentGenerated;
    this.categories = categories;
    this.billLinks = billLinks;
  }

  /**
   * Reads one page of the ledger (50 rows, newest first) with running
   * balances; the virtual opening row is on the last page only. The filter limits
   * the rows and the pagination, never the balances or the opening row.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} accountId - The account id.
   * @param {number} page - The 1-based page (parsed by `parsePage`).
   * @param {LedgerFilter} [filter] - The date / text filter (default: none).
   * @returns {Promise<LedgerResponse>} The ledger envelope (empty past the last page).
   * @throws {NotFoundException} The uniform 404 when the account is not owned.
   */
  async ledger(
    owner: OwnerContext,
    accountId: number,
    page: number,
    filter: LedgerFilter = {},
  ): Promise<LedgerResponse> {
    const account = await this.#ledgerAccount(owner, accountId);
    const pagination = buildPagination(page, LEDGER_PER_PAGE, await this.ledgerQuery.count(account.id, filter));
    const lastReconciledDate = await this.ledgerQuery.lastReconciledDate(account.id);
    const rows = page > pagination.total_pages
      ? []
      : await this.ledgerQuery.page(owner, account, page, LEDGER_PER_PAGE, filter);
    const opening = page === pagination.total_pages ? await this.ledgerQuery.openingEffective(account) : null;

    const counterparts = await this.counterpartQuery.counterparts(owner, rows);

    // Only payment-generated rows can have a bill link, so ordinary pages add no query.
    const bills = await this.billLinks.links(owner, rows.filter((row) => row.paymentGenerated).map((row) => row.id));

    return serializeLedger(account, rows, opening, pagination, lastReconciledDate, counterparts, bills);
  }

  /**
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} accountId - The account id.
   * @param {CreateTransactionDto} dto - The validated body.
   * @returns {Promise<TransactionResponse>} The new transaction.
   * @throws {NotFoundException} The uniform 404 when the account is not owned.
   * @throws {ConflictException} 409 when the account is archived.
   * @throws {BadRequestException} For an invalid amount in the account's currency.
   * @throws {UnprocessableEntityException} 422 `CATEGORY_NOT_FOUND`.
   */
  async create(owner: OwnerContext, accountId: number, dto: CreateTransactionDto): Promise<TransactionResponse> {
    const account = await this.#ledgerAccount(owner, accountId);
    const amount = parseAmountInput('amount', dto.amount, account.currency, AMOUNT_RULES);
    const categoryId = dto.category_id ?? null;
    // The 400 first, then the 422, then the archived 409.
    const categoryKind = categoryId === null ? null : await this.categories.assertAssignable(owner, categoryId);

    if (account.archivedAt) {
      throw accountArchived();
    }

    const transaction = this.transactionRepository.create({
      accountId: account.id,
      date: dto.date,
      amount,
      description: dto.description,
      notes: dto.notes ?? null,
      counterparty: dto.counterparty ?? null,
      categoryId,
      sentToAccountantAt: null,
    });
    const saved = await mapMissingCategory(categoryId, () => this.transactionRepository.save(transaction));

    // A just-created transaction is on no statement (even dated inside a finished period), cannot
    // be referenced by a bill payment yet and is not part of a transfer.
    return serializeTransaction(saved, account, false, null, categoryKind);
  }

  /**
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} accountId - The account id.
   * @param {number} transactionId - The transaction id.
   * @param {UpdateTransactionDto} dto - The validated body.
   * @returns {Promise<TransactionResponse>} The updated transaction.
   * @throws {NotFoundException} The uniform 404 when not found in this owned account.
   * @throws {ConflictException} 409 when the account is archived.
   * @throws {ForbiddenException} The uniform 403 when an organization `user` edits a
   *   payment-generated transaction.
   * @throws {BadRequestException} For an invalid amount in the account's currency; on a linked
   *   transfer row also for a zero amount or a flipped sign (`TRANSFER_DIRECTION_FIXED`).
   * @throws {UnprocessableEntityException} 422 `CATEGORY_NOT_FOUND`.
   */
  async update(
    owner: OwnerContext,
    accountId: number,
    transactionId: number,
    dto: UpdateTransactionDto,
  ): Promise<TransactionResponse> {
    const account = await this.#ledgerAccount(owner, accountId);

    const row = await this.#findTransaction(account, transactionId);
    const linked = row.transferId !== null && row.transferId !== undefined;
    // The 400s first, then the 403, the category 422, then the writers' 409s: the check order of the route.
    const edit = linked ? linkedEdit(account, row, dto) : plainEdit(account, dto);

    assertMayEdit(owner, await this.paymentGenerated.isPaymentGenerated(owner, row.id));

    if (typeof edit.categoryId === 'number') {
      await this.categories.assertAssignable(owner, edit.categoryId, row.categoryId);
    }

    return mapMissingCategory(edit.categoryId, () => (linked
      ? this.pairWriter.update(owner, accountId, row, edit)
      : this.writer.update(owner, accountId, transactionId, edit)));
  }

  /**
   * Hard-deletes a transaction.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} accountId - The account id.
   * @param {number} transactionId - The transaction id.
   * @returns {Promise<void>}
   * @throws {NotFoundException} The uniform 404 when not found in this owned account.
   * @throws {ConflictException} 409 `BILL_PAYMENT_TRANSACTION` for a linked bill-payment row (undo the
   *   payment from the bill instead; it wins over the archived and cleared 409s); 409 when the account is archived.
   */
  async delete(owner: OwnerContext, accountId: number, transactionId: number): Promise<void> {
    const account = await this.#ledgerAccount(owner, accountId);
    const row = await this.#findTransaction(account, transactionId);

    if (row.transferId !== null && row.transferId !== undefined && await this.paymentGenerated.isPaymentGenerated(owner, row.id)) {
      throw billPaymentTransaction();
    }

    await this.writer.delete(owner, accountId, transactionId);
  }

  async #ledgerAccount(owner: OwnerContext, accountId: number): Promise<Account> {
    const account = await this.accounts.findOwned(owner, accountId);

    if (!this.registry.get(account.type).carriesLedger) {
      throw ownerNotFound();
    }

    return account;
  }

  async #findTransaction(account: Account, transactionId: number): Promise<Transaction> {
    const transaction = await this.transactionRepository.findOneBy({ id: transactionId, accountId: account.id });

    if (!transaction) {
      throw ownerNotFound();
    }

    return transaction;
  }
}

function editOf(dto: UpdateTransactionDto, amount: bigint | undefined): TransactionEdit {
  return {
    amount,
    date: dto.date,
    description: dto.description,
    notes: dto.notes,
    counterparty: dto.counterparty,
    categoryId: dto.category_id,
  };
}

function plainEdit(account: Account, dto: UpdateTransactionDto): TransactionEdit {
  const amount = dto.amount === undefined ? undefined : parseAmountInput('amount', dto.amount, account.currency, AMOUNT_RULES);

  return editOf(dto, amount);
}

// The `400`s of a linked row, answered from the pre-read row before any lock: the stored sign of a
// pair never changes. The zero rule comes first, then the direction rule.
function linkedEdit(account: Account, row: Transaction, dto: UpdateTransactionDto): TransactionEdit {
  if (dto.amount === undefined) {
    return editOf(dto, undefined);
  }

  const amount = parseAmountInput('amount', dto.amount, account.currency);

  if (amount === 0n) {
    throw transferZeroAmount();
  }

  if ((amount > 0n) !== (row.amount > 0n)) {
    throw transferDirectionFixed();
  }

  return editOf(dto, amount);
}
