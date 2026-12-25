import {
  changedCategoryFields, emptyCategoryFields, fieldsFromCategory, validateCategoryFields,
} from '../../../../../../../../../assets/js/components/resources/bank/categories/pages/controllers/categoryFields.js';

describe('categoryFields', () => {
  it('starts empty, with no kind preselected', () => {
    expect(emptyCategoryFields()).toEqual({ name: '', kind: '' });
  });

  it('builds the fields of a category', () => {
    expect(fieldsFromCategory({ id: 1, name: 'Food', kind: 'expense' })).toEqual({ name: 'Food', kind: 'expense' });
    expect(fieldsFromCategory({})).toEqual({ name: '', kind: '' });
  });

  it('requires a name and a kind', () => {
    expect(validateCategoryFields({ name: '  ', kind: '' })).toEqual({
      errors: { name: 'Name is required', kind: 'Choose a kind' }, body: null,
    });
  });

  it('trims the name', () => {
    expect(validateCategoryFields({ name: ' Food ', kind: 'income' })).toEqual({
      errors: {}, body: { name: 'Food', kind: 'income' },
    });
  });

  it('limits the name to 255 code points', () => {
    expect(validateCategoryFields({ name: '\u{1F600}'.repeat(255), kind: 'income' }).errors).toEqual({});
    expect(validateCategoryFields({ name: 'a'.repeat(256), kind: 'income' }).errors).toEqual({
      name: 'Name must be at most 255 characters',
    });
  });

  it('keeps only the changed entries', () => {
    const category = { name: 'Food', kind: 'expense' };

    expect(changedCategoryFields({ name: 'Food', kind: 'expense' }, category)).toEqual({});
    expect(changedCategoryFields({ name: 'Food', kind: 'income' }, category)).toEqual({ kind: 'income' });
  });
});
