import { classifyError } from '../../../../../../../assets/js/components/resources/bank/common/bankErrors.js';
import ApiError from '../../../../../../../assets/js/client/api/ApiError.js';
import sessionExpiredError from '../../../../../../support/sessionExpiredError.js';

describe('classifyError', () => {
  it('classifies a session-expired rejection as sessionExpired, before any status rule', () => {
    expect(classifyError(sessionExpiredError())).toEqual(jasmine.objectContaining({ kind: 'sessionExpired' }));
  });

  it('does not treat a plain 401 as sessionExpired', () => {
    expect(classifyError(new ApiError(401, 'Unauthorized', 'UNAUTHORIZED')).kind).toBe('transient');
  });

  it('classifies a 404 as notFound', () => {
    expect(classifyError(new ApiError(404, 'Not found', 'NOT_FOUND')).kind).toBe('notFound');
  });

  it('classifies a 403 as forbidden, with the permission message', () => {
    expect(classifyError(new ApiError(403, 'Forbidden', 'FORBIDDEN'))).toEqual({
      kind: 'forbidden',
      code: 'FORBIDDEN',
      message: "You don't have permission to do this",
      messages: ["You don't have permission to do this"],
    });
  });

  it('classifies a 409 as a conflict, keeping the code and message', () => {
    expect(classifyError(new ApiError(409, 'Archived', 'ACCOUNT_ARCHIVED'))).toEqual({
      kind: 'conflict', code: 'ACCOUNT_ARCHIVED', message: 'Archived', messages: ['Archived'],
    });
  });

  it('lists the details of a VALIDATION_FAILED 400', () => {
    const error = new ApiError(400, 'Validation failed', 'VALIDATION_FAILED', ['name is too long', 'notes is too long']);

    expect(classifyError(error)).toEqual(jasmine.objectContaining({
      kind: 'validation', messages: ['name is too long', 'notes is too long'],
    }));
  });

  it('falls back to the message of a BAD_REQUEST 400 without details', () => {
    expect(classifyError(new ApiError(400, 'Too many decimals', 'BAD_REQUEST')).messages)
      .toEqual(['Too many decimals']);
  });

  it('falls back to the message for empty details', () => {
    expect(classifyError(new ApiError(400, 'Bad', 'BAD_REQUEST', [])).messages).toEqual(['Bad']);
  });

  it('classifies a 422 as validation with its message alone', () => {
    expect(classifyError(new ApiError(422, 'currency mismatch', 'CURRENCY_MISMATCH'))).toEqual({
      kind: 'validation', code: 'CURRENCY_MISMATCH', message: 'currency mismatch', messages: ['currency mismatch'],
    });
  });

  it('ignores the details of a 422', () => {
    expect(classifyError(new ApiError(422, 'account not found', 'ACCOUNT_NOT_FOUND', ['x'])).messages)
      .toEqual(['account not found']);
  });

  it('classifies a 5xx as transient', () => {
    expect(classifyError(new ApiError(503, 'Unavailable')).kind).toBe('transient');
  });

  it('classifies a network failure as transient', () => {
    expect(classifyError(new TypeError('Failed to fetch'))).toEqual(jasmine.objectContaining({
      kind: 'transient', message: jasmine.any(String),
    }));
  });

  it('classifies another status as transient with its message', () => {
    expect(classifyError(new ApiError(418, 'Teapot'))).toEqual(jasmine.objectContaining({
      kind: 'transient', message: 'Teapot',
    }));
  });
});
