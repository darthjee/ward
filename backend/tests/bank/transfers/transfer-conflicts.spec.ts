import { jest } from '@jest/globals';
import type { ArgumentsHost, HttpException } from '@nestjs/common';
import { transactionNotFoundInBody, transferAmountMismatch } from '../../../src/bank/body-reference-errors.js';
import {
  transactionNotLinkable,
  transactionNotLinked,
  transferCounterpartCleared,
  transferDirectionFixed,
  transferZeroAmount,
} from '../../../src/bank/transfers/transfer-conflicts.js';
import { ErrorCodes } from '../../../src/core/http/error-codes.js';
import { HttpExceptionFilter } from '../../../src/core/http/http-exception.filter.js';
import type { LoggerService } from '../../../src/core/logging/logger.service.js';

const filteredBody = (exception: HttpException): unknown => {
  const json = jest.fn();
  const response = { status: jest.fn(() => ({ json })) };
  const host = { switchToHttp: () => ({ getResponse: () => response }) } as unknown as ArgumentsHost;

  new HttpExceptionFilter({} as LoggerService).catch(exception, host);

  return (json.mock.calls[0] as unknown[])[0];
};

describe('transfer conflicts', () => {
  it.each([
    [transferDirectionFixed, 400, ErrorCodes.TRANSFER_DIRECTION_FIXED, 'A transfer\'s direction cannot be changed.'],
    [
      transferCounterpartCleared,
      409,
      ErrorCodes.TRANSFER_COUNTERPART_CLEARED,
      'The other side of this transfer is cleared — undo its statement first.',
    ],
    [transferZeroAmount, 400, ErrorCodes.VALIDATION_FAILED, 'amount of a transfer must not be zero'],
    [
      transactionNotLinked,
      409,
      ErrorCodes.TRANSACTION_NOT_LINKED,
      'This transaction is not linked to a transfer.',
    ],
    [transactionNotFoundInBody, 422, ErrorCodes.TRANSACTION_NOT_FOUND, 'transaction not found'],
    [transferAmountMismatch, 422, ErrorCodes.TRANSFER_AMOUNT_MISMATCH, 'transfer amounts do not mirror each other'],
  ])('builds an exception with its status, code and fixed message', (build, status, code, message) => {
    const exception = build();

    expect(exception.getStatus()).toBe(status);
    expect(exception.getResponse()).toEqual({ code, message });
    expect(filteredBody(exception)).toMatchObject({ statusCode: status, error: { code, message } });
  });

  it('names the direction in the sign-flip message', () => {
    expect(transferDirectionFixed().message).toContain('direction');
  });

  it('names neither sign nor direction in the zero-amount message', () => {
    expect(transferZeroAmount().message).not.toMatch(/sign|direction/i);
  });

  it.each([
    ['already_linked', 'self'],
    ['already_linked', 'counterpart'],
    ['payment_generated', 'self'],
    ['payment_generated', 'counterpart'],
  ] as const)('builds a not-linkable 409 carrying reason %s and side %s inside error', (reason, side) => {
    const exception = transactionNotLinkable(reason, side);
    const message = 'This transaction cannot be linked as a transfer.';

    expect(exception.getStatus()).toBe(409);
    expect(exception.getResponse()).toEqual({ code: ErrorCodes.TRANSACTION_NOT_LINKABLE, message, reason, side });
    expect(filteredBody(exception)).toMatchObject({
      statusCode: 409,
      error: { code: ErrorCodes.TRANSACTION_NOT_LINKABLE, message, reason, side },
    });
  });
});
