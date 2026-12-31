import { BadRequestException } from '@nestjs/common';
import { ListLedgerQueryDto, toLedgerFilter } from '../../../src/bank/transactions/dto/list-ledger-query.dto.js';
import { StrictValidationPipe } from '../../../src/core/validation/strict-validation.pipe.js';

const parse = (query: object): Promise<ListLedgerQueryDto> =>
  new StrictValidationPipe().transform(query, { type: 'custom', metatype: ListLedgerQueryDto });

describe('ListLedgerQueryDto', () => {
  it('accepts an empty query as no filter', async () => {
    expect(toLedgerFilter(await parse({}))).toEqual({});
  });

  it('accepts every parameter, trimming q', async () => {
    const dto = await parse({ page: '2', date_from: '2026-01-01', date_to: '2026-01-31', q: "  o'brien, 100% _a_  " });

    expect(dto.page).toBe('2');
    expect(toLedgerFilter(dto)).toEqual({ dateFrom: '2026-01-01', dateTo: '2026-01-31', q: "o'brien, 100% _a_" });
  });

  it.each(['', '   '])('treats the blank q %p as no filter', async (q) => {
    expect(toLedgerFilter(await parse({ q })).q).toBeUndefined();
  });

  it('counts q in code points, after trimming', async () => {
    await expect(parse({ q: ` ${'\u{1F600}'.repeat(255)} ` })).resolves.toBeInstanceOf(ListLedgerQueryDto);
    await expect(parse({ q: 'a'.repeat(256) })).rejects.toThrow(BadRequestException);
  });

  it.each(['date_from', 'date_to'])('rejects a malformed %s', async (name) => {
    for (const value of ['', '2026-1-1', '2026-02-30', '01/02/2026', ['2026-01-01', '2026-01-02']]) {
      await expect(parse({ [name]: value })).rejects.toThrow(BadRequestException);
    }
  });

  it('rejects a repeated q and an unknown parameter', async () => {
    await expect(parse({ q: ['a', 'b'] })).rejects.toThrow(BadRequestException);
    await expect(parse({ category_id: '1' })).rejects.toThrow(BadRequestException);
  });
});

describe('toLedgerFilter', () => {
  it('allows one-sided and equal-date ranges', () => {
    expect(toLedgerFilter({ date_from: '2026-01-02' })).toEqual({ dateFrom: '2026-01-02' });
    expect(toLedgerFilter({ date_to: '2026-01-02' })).toEqual({ dateTo: '2026-01-02' });
    expect(toLedgerFilter({ date_from: '2026-01-02', date_to: '2026-01-02' }))
      .toEqual({ dateFrom: '2026-01-02', dateTo: '2026-01-02' });
  });

  it('rejects a reversed range', () => {
    expect(() => toLedgerFilter({ date_from: '2026-01-03', date_to: '2026-01-02' })).toThrow(BadRequestException);
  });
});
