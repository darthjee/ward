import { BadRequestException } from '@nestjs/common';
import { LinkTransferDto } from '../../../src/bank/transfer-links/dto/link-transfer.dto.js';
import { StrictValidationPipe } from '../../../src/core/validation/strict-validation.pipe.js';

const pipe = new StrictValidationPipe();

function transform(body: Record<string, unknown>): Promise<LinkTransferDto> {
  return pipe.transform(body, { type: 'body', metatype: LinkTransferDto });
}

describe('LinkTransferDto', () => {
  it.each([1, 2147483647])('accepts counterpart_transaction_id %i', async (id) => {
    await expect(transform({ counterpart_transaction_id: id })).resolves.toMatchObject({ counterpart_transaction_id: id });
  });

  it.each([
    ['missing id', {}],
    ['string id', { counterpart_transaction_id: '2' }],
    ['null id', { counterpart_transaction_id: null }],
    ['zero id', { counterpart_transaction_id: 0 }],
    ['negative id', { counterpart_transaction_id: -1 }],
    ['fractional id', { counterpart_transaction_id: 1.5 }],
    ['id over the int column', { counterpart_transaction_id: 2147483648 }],
    ['transfer_id', { counterpart_transaction_id: 2, transfer_id: 1 }],
    ['unknown field', { counterpart_transaction_id: 2, color: 'red' }],
  ])('rejects a %s with a 400', async (_label, body) => {
    await expect(transform(body)).rejects.toThrow(BadRequestException);
  });
});
