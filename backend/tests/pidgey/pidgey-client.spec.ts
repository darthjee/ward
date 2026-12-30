import { PidgeyClient, PidgeyError, VERSION } from 'pidgey-client';

describe('pidgey-client under Jest', () => {
  it('loads the ESM-only package', () => {
    expect(VERSION).toBe('0.4.0');
    expect(new PidgeyClient({ token: 'test-token', baseUrl: 'https://pidgey.example.com' })).toBeInstanceOf(PidgeyClient);
    expect(() => new PidgeyClient({ token: 'test-token', baseUrl: 'http://pidgey.example.com' })).toThrow(PidgeyError);
  });
});
