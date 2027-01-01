import { BadRequestException } from '@nestjs/common';
import { CreateTransactionDto } from '../../../src/bank/transactions/dto/create-transaction.dto.js';
import { UpdateTransactionDto } from '../../../src/bank/transactions/dto/update-transaction.dto.js';
import { StrictValidationPipe } from '../../../src/core/validation/strict-validation.pipe.js';

const pipe = new StrictValidationPipe();
const DAY_MS = 24 * 60 * 60 * 1000;
const isoDay = (offsetDays: number): string => new Date(Date.now() + offsetDays * DAY_MS).toISOString().slice(0, 10);
const valid = { date: isoDay(0), amount: '-12.50', description: 'Coffee' };

function create(body: Record<string, unknown>): Promise<CreateTransactionDto> {
  return pipe.transform(body, { type: 'body', metatype: CreateTransactionDto });
}

function update(body: Record<string, unknown>): Promise<UpdateTransactionDto> {
  return pipe.transform(body, { type: 'body', metatype: UpdateTransactionDto });
}

describe('CreateTransactionDto', () => {
  it('accepts a valid body and trims the description', async () => {
    await expect(
      create({ ...valid, description: '  Coffee ', notes: 'n'.repeat(2000), counterparty: '  ' }),
    ).resolves.toMatchObject({
      description: 'Coffee',
      counterparty: null,
    });
  });

  it('trims a non-blank counterparty', async () => {
    await expect(create({ ...valid, counterparty: '  Jane Doe  ' })).resolves.toMatchObject({
      counterparty: 'Jane Doe',
    });
  });

  it('accepts UTC today + 1 day and a 255-character description', async () => {
    await expect(create({ ...valid, date: isoDay(1), description: 'd'.repeat(255) })).resolves.toBeDefined();
  });

  it.each([
    ['date after UTC today + 1 day', { date: isoDay(2) }],
    ['missing date', { date: undefined }],
    ['malformed date', { date: '10/01/2026' }],
    ['missing amount', { amount: undefined }],
    ['numeric amount', { amount: 12.5 }],
    ['missing description', { description: undefined }],
    ['blank description', { description: '   ' }],
    ['256-character description', { description: 'd'.repeat(256) }],
    ['2001-character notes', { notes: 'n'.repeat(2001) }],
    ['256-character counterparty', { counterparty: 'c'.repeat(256) }],
    ['account_id', { account_id: 2 }],
    ['accountId', { accountId: 2 }],
    ['userId', { userId: 2 }],
    ['organizationId', { organizationId: 2 }],
    ['sent_to_accountant_at', { sent_to_accountant_at: '2026-01-01' }],
    ['sentToAccountantAt', { sentToAccountantAt: '2026-01-01' }],
    ['balance', { balance: '1.00' }],
    ['transfer_id', { transfer_id: 1 }],
    ['transferId', { transferId: 1 }],
    ['reconciliation_id', { reconciliation_id: 1 }],
    ['reconciliationId', { reconciliationId: 1 }],
    ['unknown field', { color: 'red' }],
  ])('rejects a %s with a 400', async (_label, fields) => {
    await expect(create({ ...valid, ...fields })).rejects.toThrow(BadRequestException);
  });
});

describe('UpdateTransactionDto', () => {
  it('accepts a partial body', async () => {
    await expect(update({ notes: null })).resolves.toBeInstanceOf(UpdateTransactionDto);
    await expect(update({ amount: '1' })).resolves.toMatchObject({ amount: '1' });
  });

  it('accepts a null counterparty', async () => {
    await expect(update({ counterparty: null })).resolves.toMatchObject({ counterparty: null });
  });

  it.each([
    ['null amount', { amount: null }],
    ['null date', { date: null }],
    ['future date', { date: isoDay(2) }],
    ['blank description', { description: '' }],
    ['256-character counterparty', { counterparty: 'c'.repeat(256) }],
    ['accountId', { accountId: 3 }],
    ['sent_to_accountant_at', { sent_to_accountant_at: '2026-01-01T00:00:00Z' }],
    ['sentToAccountantAt', { sentToAccountantAt: null }],
    ['transfer_id', { transfer_id: 1 }],
    ['transferId', { transferId: 1 }],
    ['reconciliation_id', { reconciliation_id: 1 }],
    ['reconciliationId', { reconciliationId: 1 }],
    ['unknown field', { color: 'red' }],
  ])('rejects a %s with a 400', async (_label, body) => {
    await expect(update(body)).rejects.toThrow(BadRequestException);
  });
});

describe.each([
  ['CreateTransactionDto', (fields: Record<string, unknown>) => create({ ...valid, ...fields })],
  ['UpdateTransactionDto', update],
])('category_id of %s', (_name, parse) => {
  it.each([1, null])('accepts %p', async (value) => {
    await expect(parse({ category_id: value })).resolves.toMatchObject({ category_id: value });
  });

  it.each([0, -1, 1.5, '1', 2 ** 53, {}])('rejects %p with a 400', async (value) => {
    await expect(parse({ category_id: value })).rejects.toThrow(BadRequestException);
  });

  it('rejects categoryId with a 400', async () => {
    await expect(parse({ categoryId: 1 })).rejects.toThrow(BadRequestException);
  });
});

describe('classification', () => {
  it.each(['application', 'withdrawal', 'yield', 'other'])('accepts %p on create and update', async (classification) => {
    await expect(create({ ...valid, classification })).resolves.toMatchObject({ classification });
    await expect(update({ classification })).resolves.toMatchObject({ classification });
  });

  it.each([null, '', 'Yield', 'dividend', 1])('rejects %p on create and update', async (classification) => {
    await expect(create({ ...valid, classification })).rejects.toThrow(BadRequestException);
    await expect(update({ classification })).rejects.toThrow(BadRequestException);
  });
});
