import { BadRequestException } from '@nestjs/common';
import { CreateTransferDto } from '../../../src/bank/transfers/dto/create-transfer.dto.js';
import { transferInput } from '../../../src/bank/transfers/transfer-body.js';
import { StrictValidationPipe } from '../../../src/core/validation/strict-validation.pipe.js';

const pipe = new StrictValidationPipe();
const DAY_MS = 24 * 60 * 60 * 1000;
const isoDay = (offsetDays: number): string => new Date(Date.now() + offsetDays * DAY_MS).toISOString().slice(0, 10);
const valid = { destination_account_id: 2, amount: '150.00', date: isoDay(0) };

function transform(body: Record<string, unknown>): Promise<CreateTransferDto> {
  return pipe.transform(body, { type: 'body', metatype: CreateTransferDto });
}

describe('CreateTransferDto', () => {
  it('accepts a minimal body with a positive magnitude', async () => {
    const dto = await transform(valid);

    expect(transferInput(dto, 'BRL').amount).toBe(15000n);
  });

  it('accepts UTC today + 1 day, 255-character description and 2000-character notes', async () => {
    const body = { ...valid, date: isoDay(1), description: 'd'.repeat(255), notes: 'n'.repeat(2000) };

    await expect(transform(body)).resolves.toBeInstanceOf(CreateTransferDto);
  });

  it.each([
    ['date after UTC today + 1 day', { date: isoDay(2) }],
    ['missing date', { date: undefined }],
    ['missing amount', { amount: undefined }],
    ['numeric amount', { amount: 150 }],
    ['missing destination', { destination_account_id: undefined }],
    ['string destination', { destination_account_id: '2' }],
    ['zero destination', { destination_account_id: 0 }],
    ['fractional destination', { destination_account_id: 1.5 }],
    ['destination over the int column', { destination_account_id: 2147483648 }],
    ['numeric description', { description: 1 }],
    ['256-character description', { description: 'd'.repeat(256) }],
    ['2001-character notes', { notes: 'n'.repeat(2001) }],
    ['account_id', { account_id: 1 }],
    ['transfer_id', { transfer_id: 1 }],
    ['userId', { userId: 1 }],
    ['unknown field', { color: 'red' }],
  ])('rejects a %s with a 400', async (_label, fields) => {
    await expect(transform({ ...valid, ...fields })).rejects.toThrow(BadRequestException);
  });

  it.each([
    ['zero', '0.00'],
    ['negative', '-1.00'],
    ['too many decimals', '1.001'],
    ['over-bound', '100000000000.01'],
    ['malformed', 'ten'],
  ])('rejects a %s amount with a 400', async (_label, amount) => {
    const dto = await transform({ ...valid, amount });

    expect(() => transferInput(dto, 'BRL')).toThrow(BadRequestException);
  });
});
