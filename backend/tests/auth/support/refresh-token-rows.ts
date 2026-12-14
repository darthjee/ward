import { RefreshToken } from '../../../src/auth/entities/refresh-token.entity.js';
import { hashToken } from '../../../src/core/auth/token-hash.js';

// Refresh-token row lookup shared by the refresh/logout e2e specs (`auth.controller.refresh-logout`,
// `auth.controller.refresh-logout.account-status`).

/**
 * Finds the stored row of a plaintext refresh token, matching on its hash.
 * @param {RefreshToken[]} rows - The stored refresh-token rows.
 * @param {string} refreshToken - The plaintext refresh token.
 * @returns {RefreshToken} The matching row.
 * @throws {Error} When no row matches the token.
 */
export function refreshTokenRowOf(rows: RefreshToken[], refreshToken: string): RefreshToken {
  const row = rows.find((candidate) => candidate.tokenHash === hashToken(refreshToken));

  if (!row) {
    throw new Error('refresh token row not found');
  }

  return row;
}
