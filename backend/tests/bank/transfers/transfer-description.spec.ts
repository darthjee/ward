import { transferDescriptions } from '../../../src/bank/transfers/transfer-description.js';

describe('transferDescriptions', () => {
  it('names the other account on each side', () => {
    expect(transferDescriptions('Checking', 'Savings')).toEqual({
      source: 'Transfer to Savings',
      destination: 'Transfer from Checking',
    });
  });

  it('cuts a long multi-byte name to exactly 255 code points', () => {
    const name = '🏦'.repeat(255);
    const { source, destination } = transferDescriptions(name, name);

    expect([...source]).toHaveLength(255);
    expect([...destination]).toHaveLength(255);
    expect(source).toBe(`Transfer to ${'🏦'.repeat(243)}`);
    expect(destination).toBe(`Transfer from ${'🏦'.repeat(241)}`);
  });
});
