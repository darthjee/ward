import {
  buildCategoryFormHandlers, readCategoryId,
} from '../../../../../../../../../assets/js/components/resources/bank/categories/pages/hooks/useCategoryForm.js';

describe('useCategoryForm builders', () => {
  describe('readCategoryId', () => {
    it('reads the id on the edit page, in both contexts', () => {
      expect(readCategoryId(true, '#/bank/categories/7/edit')).toBe('7');
      expect(readCategoryId(true, '#/orgs/5/bank/categories/8/edit')).toBe('8');
    });

    it('has none on the new page', () => {
      expect(readCategoryId(false, '#/bank/categories/new')).toBeUndefined();
    });
  });

  describe('buildCategoryFormHandlers', () => {
    const fields = { name: 'Food', kind: 'expense' };
    const event = () => jasmine.createSpyObj('event', ['preventDefault']);
    let controller;

    beforeEach(() => {
      controller = jasmine.createSpyObj('controller', ['create', 'update']);
    });

    it('creates on the new page', () => {
      const submitted = event();

      buildCategoryFormHandlers({ controller, fields, category: null, edit: false }).onSubmit(submitted);

      expect(submitted.preventDefault).toHaveBeenCalled();
      expect(controller.create).toHaveBeenCalledWith(fields);
    });

    it('updates and retries the loaded category on the edit page', () => {
      const category = { id: 7 };
      const handlers = buildCategoryFormHandlers({ controller, fields, category, edit: true });

      handlers.onSubmit(event());
      handlers.onRetry();

      expect(controller.update.calls.allArgs()).toEqual([[category, fields], [category, fields]]);
    });

    it('does nothing before the category is loaded', () => {
      buildCategoryFormHandlers({ controller, fields: null, category: null, edit: true }).onSubmit(event());

      expect(controller.update).not.toHaveBeenCalled();
    });

    it('reloads on the load Retry', () => {
      const reload = jasmine.createSpy('reload');

      buildCategoryFormHandlers({ controller, fields, category: null, edit: true, reload }).onRetryLoad();

      expect(reload).toHaveBeenCalled();
    });
  });
});
