import { Module } from '@nestjs/common';
import { AuthService } from '../../../../src/auth/auth.service.js';

// Stands in for `AuthModule` in the sweep e2e spec (through `jest.mock`): only the recipient read.

/** The addresses the fake knows, by user id; a user without one has no recipient. */
export const mockRecipients = new Map<number, string>();

@Module({
  providers: [{
    provide: AuthService,
    useValue: {
      findReminderRecipient: async (userId: number) => {
        const email = mockRecipients.get(userId);
        return email ? { email } : null;
      },
    },
  }],
  exports: [AuthService],
})
// NestJS module classes are intentionally empty; all behavior lives in @Module().
// eslint-disable-next-line @typescript-eslint/no-extraneous-class
export class AuthModule {}
