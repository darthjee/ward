import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import type { AccessTokenPayload } from '../../../src/core/auth/access-token-payload.js';
import { getCurrentUser } from '../../../src/core/auth/current-user.decorator.js';

function contextFor(request: Record<string, unknown>): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => jest.fn(),
    getClass: () => jest.fn(),
  } as unknown as ExecutionContext;
}

describe('getCurrentUser', () => {
  describe('when the request has an authenticated user', () => {
    const user: AccessTokenPayload = {
      sub: 1,
      sid: '3f2b8c1e-9d4a-4e6b-8a1f-2c5d7e9f0a1b',
      username: 'darthjee',
      isAdmin: false,
    };

    it('returns the user unchanged', () => {
      expect(getCurrentUser(undefined, contextFor({ user }))).toBe(user);
    });
  });

  describe('when the request has no authenticated user', () => {
    it('throws UnauthorizedException', () => {
      expect(() => getCurrentUser(undefined, contextFor({}))).toThrow(
        new UnauthorizedException('Missing authenticated user'),
      );
    });
  });
});
