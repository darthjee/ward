import { StrictValidationPipe } from '../../../core/validation/strict-validation.pipe.js';
import { CreateAccountDto } from '../../dto/create-account.dto.js';
import { UpdateAccountDto } from '../../dto/update-account.dto.js';

// Validation helpers shared by the account DTO unit specs (`account-dtos.spec.ts` and
// `account-dtos.nested.spec.ts`): run a body through the strict pipe as a create or update DTO,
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
