import linkedRow from './linkedRow.js';

describe('linkedRow', () => {
  it('builds a row linked to an open counterpart', () => {
    expect(linkedRow().transfer.counterpart).toEqual(jasmine.objectContaining({
      account_name: 'Savings', cleared: false, account_archived: false,
    }));
  });

  it('applies the overrides', () => {
    const row = linkedRow({ cleared: true }, { id: 9 });

    expect(row.id).toBe(9);
    expect(row.transfer.counterpart.cleared).toBeTrue();
  });
});
