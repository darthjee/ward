import { BadRequestException, ConflictException } from '@nestjs/common';
import { ErrorCodes } from '../core/error-codes.js';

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
