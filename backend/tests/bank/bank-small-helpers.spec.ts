import { trimToNull } from '../../src/bank/dto/field-validators.js';
import { bigintTransformer } from '../../src/bank/entities/bigint.transformer.js';

describe('bigintTransformer', () => {
  it('writes bigints as decimal strings and keeps null/undefined', () => {
    expect(bigintTransformer.to(-12345678901234567n)).toBe('-12345678901234567');
    expect(bigintTransformer.to(null)).toBeNull();
    expect(bigintTransformer.to(undefined)).toBeUndefined();
  });

  it('reads MySQL strings (and numbers) as bigints, never through a float', () => {
    expect(bigintTransformer.from('9007199254740993')).toBe(9007199254740993n);
    expect(bigintTransformer.from(42)).toBe(42n);
    expect(bigintTransformer.from(null)).toBeNull();
  });
});

describe('trimToNull', () => {
  it('trims, blanks to null and leaves non-strings alone', () => {
    expect(trimToNull({ value: ' a ' })).toBe('a');
    expect(trimToNull({ value: '  ' })).toBeNull();
    expect(trimToNull({ value: 5 })).toBe(5);
  });
});
