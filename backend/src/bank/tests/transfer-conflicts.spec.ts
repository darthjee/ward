import { jest } from '@jest/globals';
import type { ArgumentsHost, HttpException } from '@nestjs/common';
import { ErrorCodes } from '../../core/error-codes.js';
import { HttpExceptionFilter } from '../../core/http-exception.filter.js';
import type { LoggerService } from '../../core/logger.service.js';
import { transferCounterpartCleared, transferDirectionFixed, transferZeroAmount } from '../transfer-conflicts.js';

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
});
