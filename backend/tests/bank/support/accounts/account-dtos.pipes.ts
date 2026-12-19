import { CreateAccountDto } from '../../../../src/bank/accounts/dto/create-account.dto.js';
import { UpdateAccountDto } from '../../../../src/bank/accounts/dto/update-account.dto.js';
import { StrictValidationPipe } from '../../../../src/core/validation/strict-validation.pipe.js';

// Validation helpers shared by the account DTO unit specs (`accounts/account-dtos.spec.ts` and
// `account-types/account-dtos.nested.spec.ts`): run a body through the strict pipe as a create or update DTO,
// and build an ISO day relative to today.

const pipe = new StrictValidationPipe();
const DAY_MS = 24 * 60 * 60 * 1000;
export const isoDay = (offsetDays: number): string => new Date(Date.now() + offsetDays * DAY_MS).toISOString().slice(0, 10);

export function create(body: Record<string, unknown>): Promise<CreateAccountDto> {
  return pipe.transform(body, { type: 'body', metatype: CreateAccountDto });
}

export function update(body: Record<string, unknown>): Promise<UpdateAccountDto> {
  return pipe.transform(body, { type: 'body', metatype: UpdateAccountDto });
}
