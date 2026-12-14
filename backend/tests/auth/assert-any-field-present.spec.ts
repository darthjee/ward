import { BadRequestException } from '@nestjs/common';
import { assertAnyFieldPresent } from '../../src/auth/assert-any-field-present.js';

describe('assertAnyFieldPresent', () => {
  it('throws BadRequestException when username, email, and newPassword are all absent', () => {
    expect(() => assertAnyFieldPresent({})).toThrow(
      new BadRequestException('At least one of username, email, or newPassword is required'),
    );
  });

  it('does not throw when only username is present', () => {
    expect(() => assertAnyFieldPresent({ username: 'alice' })).not.toThrow();
  });

  it('does not throw when only email is present', () => {
    expect(() => assertAnyFieldPresent({ email: 'alice@example.com' })).not.toThrow();
  });

  it('does not throw when only newPassword is present', () => {
    expect(() => assertAnyFieldPresent({ newPassword: 'new-password' })).not.toThrow();
  });

  it('does not throw when locale is an allowlisted value', () => {
    expect(() => assertAnyFieldPresent({ locale: 'pt-BR' })).not.toThrow();
  });

  it('does not throw when locale is an explicit null', () => {
    expect(() => assertAnyFieldPresent({ locale: null })).not.toThrow();
  });
});
