import { Injectable, NotImplementedException } from '@nestjs/common';
import type { Transaction } from './entities/transaction.entity.js';
import type { TransactionResponse } from './transaction-response.js';
import type { TransactionEdit } from './transaction.writer.js';
import type { OwnerContext } from '../core/owner-context.js';

/** The locked, pair-aware writes of the rows of a linked transfer (lazy `BankModule`). */
@Injectable()
export class TransferPairWriter {
  /**
   * Edits one side of a transfer under the pair locks.
   * @param {OwnerContext} _owner - The resolved owner.
   * @param {number} _accountId - The account id of the addressed row.
   * @param {Transaction} _row - The addressed row as pre-read, with its `transferId`.
   * @param {TransactionEdit} _edit - The validated fields.
   * @returns {Promise<TransactionResponse>} The updated transaction.
   */
  async update(_owner: OwnerContext, _accountId: number, _row: Transaction, _edit: TransactionEdit): Promise<TransactionResponse> {
    throw new NotImplementedException();
  }
}
