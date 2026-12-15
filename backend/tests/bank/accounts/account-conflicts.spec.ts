import { ConflictException } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import {
  accountArchived,
  accountHasTransactions,
  accountNameTaken,
  currencyLocked,
  mapNameClash,
} from '../../../src/bank/accounts/account-conflicts.js';
import { ErrorCodes } from '../../../src/core/http/error-codes.js';

describe('account conflicts', () => {
  it.each([
    [accountNameTaken, ErrorCodes.ACCOUNT_NAME_TAKEN],
    [accountHasTransactions, ErrorCodes.ACCOUNT_HAS_TRANSACTIONS],
    [accountArchived, ErrorCodes.ACCOUNT_ARCHIVED],
    [currencyLocked, ErrorCodes.CURRENCY_LOCKED],
  ])('builds a 409 with its code', (build, code) => {
    const exception = build();

    expect(exception).toBeInstanceOf(ConflictException);
    expect(exception.getResponse()).toEqual({ code, message: expect.any(String) });
  });

  it('maps a duplicate entry to ACCOUNT_NAME_TAKEN and passes everything else through', async () => {
    const duplicate = new QueryFailedError('q', [], Object.assign(new Error('dup'), { code: 'ER_DUP_ENTRY' }));

    await expect(mapNameClash(async () => 'ok')).resolves.toBe('ok');
    await expect(mapNameClash(async () => { throw duplicate; })).rejects.toThrow(ConflictException);
    await expect(mapNameClash(async () => { throw new Error('boom'); })).rejects.toThrow('boom');
  });
});
