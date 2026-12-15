import { CreateTransferDto } from '../../../src/bank/transfers/dto/create-transfer.dto.js';
import { transferInput, type TransferInput } from '../../../src/bank/transfers/transfer-body.js';
import { StrictValidationPipe } from '../../../src/core/validation/strict-validation.pipe.js';

const pipe = new StrictValidationPipe();
const valid = { destination_account_id: 2, amount: '150', date: '2026-01-10' };

async function input(fields: Record<string, unknown>, currency = 'BRL'): Promise<TransferInput> {
  const dto: CreateTransferDto = await pipe.transform({ ...valid, ...fields }, {
    type: 'body',
    metatype: CreateTransferDto,
  });

  return transferInput(dto, currency);
}

describe('transferInput', () => {
  it('normalises the body, trimming description and notes', async () => {
    await expect(input({ description: '  Top-up ', notes: ' note ' })).resolves.toEqual({
      destinationId: 2,
      amount: 15000n,
      date: '2026-01-10',
      description: 'Top-up',
      notes: 'note',
    });
  });

  it.each([
    ['absent', {}],
    ['blank', { description: '   ', notes: '  ' }],
    ['null', { description: null, notes: null }],
  ])('turns an %s description and notes into null', async (_label, fields) => {
    await expect(input(fields)).resolves.toMatchObject({ description: null, notes: null });
  });

  it("uses the source currency's exponent", async () => {
    await expect(input({}, 'JPY')).resolves.toMatchObject({ amount: 150n });
    await expect(input({ amount: '1.5' }, 'JPY')).rejects.toMatchObject({ status: 400 });
  });

  it('names a non-positive amount', async () => {
    await expect(input({ amount: '0' })).rejects.toMatchObject({
      response: { code: 'VALIDATION_FAILED', message: 'amount must be greater than zero' },
    });
  });
});
