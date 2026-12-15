import { BadRequestException } from '@nestjs/common';
import { parseAmountInput } from '../amount-input.js';
import type { CreateTransferDto } from './dto/create-transfer.dto.js';
import { ErrorCodes } from '../../core/http/error-codes.js';

/** A validated transfer request, with the amount as a positive magnitude. */
export interface TransferInput {
  destinationId: number;
  amount: bigint;
  date: string;
  description: string | null;
  notes: string | null;
}

/**
 * Normalises a validated transfer body against the source account's currency:
 * the amount must be greater than zero, fit the currency's exponent and be at
 * most 10^13 minor units; a blank (already trimmed) or missing `description` /
 * `notes` becomes `null`.
 * @param {CreateTransferDto} dto - The validated body.
 * @param {string} currency - The source account's currency.
 * @returns {TransferInput} The normalised input.
 * @throws {BadRequestException} 400 on an invalid amount.
 */
export function transferInput(dto: CreateTransferDto, currency: string): TransferInput {
  const amount = parseAmountInput('amount', dto.amount, currency, {});
  if (amount <= 0n) {
    throw new BadRequestException({ code: ErrorCodes.VALIDATION_FAILED, message: 'amount must be greater than zero' });
  }

  return {
    destinationId: dto.destination_account_id,
    amount,
    date: dto.date,
    description: dto.description || null,
    notes: dto.notes || null,
  };
}
