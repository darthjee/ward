import { normaliseRate } from '../../../src/bank/account-types/rate.js';

describe('normaliseRate', () => {
  it.each([
    ['1.9900', '1.99'],
    ['0.0000', '0'],
    ['100.0000', '100'],
    ['2.5000', '2.5'],
    ['0.0001', '0.0001'],
    ['10', '10'],
    ['1.99', '1.99'],
  ])('normalises %p to %p', (stored, expected) => {
    expect(normaliseRate(stored)).toBe(expected);
  });
});
