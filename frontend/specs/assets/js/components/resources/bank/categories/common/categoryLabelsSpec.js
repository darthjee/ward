import {
  KIND_OPTIONS, kindLabel,
} from '../../../../../../../../assets/js/components/resources/bank/categories/common/categoryLabels.js';

describe('categoryLabels', () => {
  it('lists the kind options', () => {
    expect(KIND_OPTIONS).toEqual([['income', 'Income'], ['expense', 'Expense']]);
  });

  it('labels each kind and blanks unknown ones', () => {
    expect(kindLabel('income')).toBe('Income');
    expect(kindLabel('expense')).toBe('Expense');
    expect(kindLabel('other')).toBe('');
    expect(kindLabel(null)).toBe('');
  });
});
