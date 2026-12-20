import { defaultDebtState, type DebtState } from '../../../../src/bank/account-types/debt-details.js';
import type { DebtDetailsDto } from '../../../../src/bank/account-types/dto/debt-details.dto.js';
import { DebtDetails } from '../../../../src/bank/entities/debt-details.entity.js';

// Builders shared by the DebtAccountHandler unit specs (`debt-account.handler.spec.ts` and
// `debt-account.handler.update.spec.ts`): a BRL currency context, a stored details row and a
// typed debt DTO.

export const BRL = { currency: 'BRL' };

export function stored(overrides: Partial<DebtState> = {}): DebtDetails {
  return Object.assign(new DebtDetails(), {
    accountId: 1,
    ...defaultDebtState(),
    interestRate: '1.9900',
    interestPeriod: 'monthly',
    instalmentAmount: 50000n,
    instalmentFrequency: 'yearly',
    dueDay: 10,
    dueMonth: 3,
    instalmentCount: 12,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });
}

export const debt = (fields: Partial<DebtDetailsDto>): DebtDetailsDto => fields as DebtDetailsDto;
