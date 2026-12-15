import { BadRequestException, ConflictException } from '@nestjs/common';
import { ErrorCodes } from '../../core/http/error-codes.js';

/*
 * The messages are fixed static text: they never carry an amount, name or id, and never echo input.
 * The merged frontend builds the counterpart-named text itself, keyed on the code.
 */

/**
 * @returns {BadRequestException} 400: the new amount has the opposite sign of the linked row.
 */
export function transferDirectionFixed(): BadRequestException {
  return new BadRequestException({
    code: ErrorCodes.TRANSFER_DIRECTION_FIXED,
    message: 'A transfer\'s direction cannot be changed.',
  });
}

/** Why a row cannot be linked (or unlinked) as a transfer. */
export type NotLinkableReason = 'already_linked' | 'payment_generated';

/** Which row of the link request is blocking: the path row or the named counterpart. */
export type NotLinkableSide = 'self' | 'counterpart';

/**
 * The `reason` / `side` pair is carried inside `error` by the exception filter.
 * @param {NotLinkableReason} reason - Why the row is blocked.
 * @param {NotLinkableSide} side - Which row is blocked.
 * @returns {ConflictException} 409: one of the rows is already linked or is a bill payment.
 */
export function transactionNotLinkable(reason: NotLinkableReason, side: NotLinkableSide): ConflictException {
  return new ConflictException({
    code: ErrorCodes.TRANSACTION_NOT_LINKABLE,
    message: 'This transaction cannot be linked as a transfer.',
    reason,
    side,
  });
}

/**
 * @returns {ConflictException} 409: the row is not part of a transfer, so there is nothing to unlink.
 */
export function transactionNotLinked(): ConflictException {
  return new ConflictException({
    code: ErrorCodes.TRANSACTION_NOT_LINKED,
    message: 'This transaction is not linked to a transfer.',
  });
}

/**
 * @returns {ConflictException} 409: the other side of the transfer is part of a finished reconciliation.
 */
export function transferCounterpartCleared(): ConflictException {
  return new ConflictException({
    code: ErrorCodes.TRANSFER_COUNTERPART_CLEARED,
    message: 'The other side of this transfer is cleared — undo its statement first.',
  });
}

/**
 * The code is explicit: a string message alone would be reported as `BAD_REQUEST`.
 * @returns {BadRequestException} 400: the amount of a linked row cannot be zero.
 */
export function transferZeroAmount(): BadRequestException {
  return new BadRequestException({
    code: ErrorCodes.VALIDATION_FAILED,
    message: 'amount of a transfer must not be zero',
  });
}
