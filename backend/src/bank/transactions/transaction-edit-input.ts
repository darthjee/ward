import { BadRequestException } from '@nestjs/common';
import type { UpdateTransactionDto } from './dto/update-transaction.dto.js';
import { isClassifiedAccountType, type TransactionClassification } from './transaction-classification.js';
import type { TransactionEdit } from './transaction-edit-rules.js';
import { ErrorCodes } from '../../core/http/error-codes.js';
import { parseAmountInput } from '../amount-input.js';
import type { Account } from '../entities/account.entity.js';
import type { Transaction } from '../entities/transaction.entity.js';
import { transferDirectionFixed, transferZeroAmount } from '../transfers/transfer-conflicts.js';

// Turns a validated request into the fields to write, answering the `400`s that need the account
// or the stored row.

/** A transaction amount is never zero. */
export const AMOUNT_RULES = { nonZero: true };

/**
 * @param {Account} account - The owned account of the request.
 * @param {TransactionClassification | undefined} classification - The sent value, if any.
 * @returns {void}
 * @throws {BadRequestException} 400 `VALIDATION_FAILED` when sent for a non-investment account.
 */
export function assertClassifiable(account: Account, classification: TransactionClassification | undefined): void {
  if (classification !== undefined && !isClassifiedAccountType(account.type)) {
    throw new BadRequestException({
      code: ErrorCodes.VALIDATION_FAILED,
      message: 'classification is only accepted on investment accounts',
    });
  }
}

/**
 * @param {Account} account - The row's account.
 * @param {UpdateTransactionDto} dto - The validated body.
 * @returns {TransactionEdit} The edit of an unlinked row.
 * @throws {BadRequestException} For an invalid or zero amount.
 */
export function plainEdit(account: Account, dto: UpdateTransactionDto): TransactionEdit {
  const amount = dto.amount === undefined ? undefined : parseAmountInput('amount', dto.amount, account.currency, AMOUNT_RULES);

  return editOf(dto, amount);
}

/**
 * The `400`s of a linked row, answered from the pre-read row before any lock: the stored sign of a
 * pair never changes. The zero rule comes first, then the direction rule.
 * @param {Account} account - The row's account.
 * @param {Transaction} row - The row as pre-read.
 * @param {UpdateTransactionDto} dto - The validated body.
 * @returns {TransactionEdit} The edit of a linked transfer row.
 * @throws {BadRequestException} For an invalid or zero amount, or a flipped sign.
 */
export function linkedEdit(account: Account, row: Transaction, dto: UpdateTransactionDto): TransactionEdit {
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

function editOf(dto: UpdateTransactionDto, amount: bigint | undefined): TransactionEdit {
  return {
    amount,
    date: dto.date,
    description: dto.description,
    notes: dto.notes,
    counterparty: dto.counterparty,
    categoryId: dto.category_id,
    classification: dto.classification,
  };
}
