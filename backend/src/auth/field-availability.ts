import { ConflictException } from '@nestjs/common';
import { Not, type Repository } from 'typeorm';
import type { User } from './entities/user.entity.js';
import { ErrorCodes } from '../core/http/error-codes.js';

// The username / email uniqueness pre-checks of `AuthService`.

// Specific error code attached to the `409` thrown when a field's value is taken.
const TAKEN_CODES = { username: ErrorCodes.USERNAME_TAKEN, email: ErrorCodes.EMAIL_TAKEN } as const;

/** A user field that must be unique. */
export type UniqueUserField = keyof typeof TAKEN_CODES;

/**
 * Checks that a new registration's username and email are both free.
 * @param {Repository<User>} users - The user repository.
 * @param {string} username - Candidate username.
 * @param {string} email - Candidate email.
 * @returns {Promise<void>} Resolves once both are confirmed available.
 * @throws {ConflictException} `USERNAME_TAKEN` or `EMAIL_TAKEN`.
 */
export async function assertAvailable(users: Repository<User>, username: string, email: string): Promise<void> {
  const existing = await users.findOne({
    where: [{ username }, { email }],
  });

  if (!existing) {
    return;
  }

  const field = existing.username === username ? 'username' : 'email';
  throw new ConflictException({ code: TAKEN_CODES[field], message: `${field} is not available` });
}

/**
 * Checks that a field's value is free for a user to claim, excluding that user's own row.
 * @param {Repository<User>} users - The user repository.
 * @param {{ field: UniqueUserField, value: string, excludeUserId: number }} claim - The claimed
 *   field, its value and the claiming user.
 * @param {string} message - The conflict message.
 * @returns {Promise<void>} Resolves once the value is confirmed available.
 * @throws {ConflictException} `USERNAME_TAKEN` or `EMAIL_TAKEN`.
 */
export async function assertFieldAvailable(
  users: Repository<User>,
  { field, value, excludeUserId }: { field: UniqueUserField; value: string; excludeUserId: number },
  message: string,
): Promise<void> {
  const existing = await users.findOne({
    where: { [field]: value, id: Not(excludeUserId) },
  });

  if (existing) {
    throw new ConflictException({ code: TAKEN_CODES[field], message });
  }
}
