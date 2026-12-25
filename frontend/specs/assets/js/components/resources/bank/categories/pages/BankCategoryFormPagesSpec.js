import BankCategoryNew from '../../../../../../../../assets/js/components/resources/bank/categories/pages/BankCategoryNew.jsx';
import BankCategoryEdit from '../../../../../../../../assets/js/components/resources/bank/categories/pages/BankCategoryEdit.jsx';
import BankCategoryFormHelper from '../../../../../../../../assets/js/components/resources/bank/categories/pages/helpers/BankCategoryFormHelper.jsx';
import { itGatesThePageByRole } from '../../../../../../../support/roleGatedPageExamples.js';

describe('BankCategoryNew', () => {
  itGatesThePageByRole({ Page: BankCategoryNew, Helper: BankCategoryFormHelper, hash: '#/orgs/5/bank/categories/new' });
});

describe('BankCategoryEdit', () => {
  itGatesThePageByRole({
    Page: BankCategoryEdit, Helper: BankCategoryFormHelper, hash: '#/orgs/5/bank/categories/7/edit',
  });
});
