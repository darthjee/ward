import { ALICE_ORG } from './build-bank-test-app.js';

/** A JSON request body / extra account fields. */
export type Body = Record<string, unknown>;

export const CONTEXTS: Array<[string, number | null]> = [['Personal', null], ['organization', ALICE_ORG]];

export const uniqueName = (label: string): string => `${label} ${Math.random().toString(36).slice(2)}`;

export const ACCOUNT_NOT_FOUND = { error: { code: 'ACCOUNT_NOT_FOUND', message: 'account not found' }, statusCode: 422 };

export const CURRENCY_MISMATCH = { error: { code: 'CURRENCY_MISMATCH', message: 'currency mismatch' }, statusCode: 422 };
