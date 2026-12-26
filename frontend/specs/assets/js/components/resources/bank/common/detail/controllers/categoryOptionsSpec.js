import {
  categoryLabel,
  offeredCategories,
  pickedCategoryId,
} from '../../../../../../../../../assets/js/components/resources/bank/common/detail/controllers/categoryOptions.js';

const FOOD = { id: 1, name: 'Food', kind: 'expense', archived_at: null };
const OLD = { id: 2, name: 'Old', kind: 'expense', archived_at: '2026-01-01T00:00:00Z' };
const SALARY = { id: 3, name: 'Salary', kind: 'income', archived_at: null };
const CATEGORIES = [FOOD, OLD, SALARY];

describe('categoryOptions', () => {
  describe('offeredCategories', () => {
    it('drops archived categories, keeping the order', () => {
      expect(offeredCategories(CATEGORIES)).toEqual([FOOD, SALARY]);
    });

    it('keeps the edited row\'s own archived category', () => {
      expect(offeredCategories(CATEGORIES, { category_id: 2 })).toEqual(CATEGORIES);
    });

    it('offers nothing without a list', () => {
      expect(offeredCategories(null)).toEqual([]);
    });
  });

  describe('pickedCategoryId', () => {
    it('returns the numeric id of an offered category', () => {
      expect(pickedCategoryId(CATEGORIES, null, '3')).toBe(3);
    });

    it('returns null for none or a category not offered', () => {
      expect(pickedCategoryId(CATEGORIES, null, '')).toBeNull();
      expect(pickedCategoryId(CATEGORIES, null, '2')).toBeNull();
    });
  });

  describe('categoryLabel', () => {
    it('is the name', () => {
      expect(categoryLabel(FOOD)).toBe('Food');
    });

    it('marks an archived category', () => {
      expect(categoryLabel(OLD)).toBe('Old (archived)');
    });
  });
});
