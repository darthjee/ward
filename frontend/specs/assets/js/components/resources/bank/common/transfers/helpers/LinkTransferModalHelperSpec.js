import Modal from 'react-bootstrap/cjs/Modal.js';
import LinkTransferModalHelper, {
  EMPTY_LEDGER_TEXT, emptyAccountsText,
} from '../../../../../../../../../assets/js/components/resources/bank/common/transfers/helpers/LinkTransferModalHelper.jsx';
import BankPagination from '../../../../../../../../../assets/js/components/resources/bank/common/BankPagination.jsx';
import { initialLinkPicker } from '../../../../../../../../../assets/js/components/resources/bank/common/transfers/controllers/TransferLinkController.js';
import { renderedOutput } from '../../../../../../../../support/renderedOutput.js';
import linkedRow from '../../../../../../../../support/linkedRow.js';

const ACCOUNT = { id: 3, name: 'Checking', currency: 'BRL' };
const ROW = {
  id: 7, date: '2026-03-10', description: 'Move', amount: '-100.00', payment_generated: false, transfer: null,
};
const SAVINGS = { id: 4, name: 'Savings', type: 'regular', currency: 'BRL' };
const LOAN = { id: 5, name: 'Car loan', type: 'debt', currency: 'BRL' };
const GROUPS = [
  { type: 'regular', label: 'Accounts', accounts: [SAVINGS] },
  { type: 'debt', label: 'Debts', accounts: [LOAN] },
];
const ELIGIBLE = {
  id: 8, date: '2026-03-10', description: 'Deposit', amount: '100.00', payment_generated: false, transfer: null,
};
const BILL = { ...ELIGIBLE, id: 9, description: 'Bill', payment_generated: true };
const LINKED = linkedRow({}, { id: 10, amount: '100.00', description: 'Linked' });
const WRONG = { ...ELIGIBLE, id: 11, description: 'Wrong', amount: '99.00' };

function findAll(node, predicate, acc = []) {
  if (Array.isArray(node)) {
    node.forEach((child) => findAll(child, predicate, acc));
    return acc;
  }

  if (!node || typeof node !== 'object') {
    return acc;
  }

  if (predicate(node)) {
    acc.push(node);
  }

  return findAll(node.props?.children, predicate, acc);
}

describe('LinkTransferModalHelper', () => {
  let handlers;

  beforeEach(() => {
    handlers = jasmine.createSpyObj('handlers', [
      'onChooseAccount', 'onBack', 'onNavigate', 'onPick', 'onRetry', 'onDismiss', 'onClose',
    ]);
  });

  function state(overrides = {}) {
    return {
      ...initialLinkPicker(),
      accounts: { groups: GROUPS, loading: false, error: null },
      account: ACCOUNT,
      row: ROW,
      selfHref: '#/bank/accounts/3',
      ...overrides,
    };
  }

  function rowStep(overrides = {}) {
    return state({
      step: 'row',
      target: SAVINGS,
      ledger: { transactions: [ELIGIBLE, BILL, LINKED, WRONG], pagination: { page: 1, total_pages: 3 } },
      ...overrides,
    });
  }

  function body(overrides) {
    return renderedOutput(LinkTransferModalHelper.renderBody(overrides, handlers));
  }

  function clickables(element) {
    return findAll(element, (node) => typeof node.props?.onClick === 'function');
  }

  describe('.renderBody', () => {
    it('names the row being linked', () => {
      expect(body(state()).contains('Linking “Move”')).toBeTrue();
    });

    describe('on the account step', () => {
      it('lists the eligible accounts grouped by type', () => {
        expect(body(state()).containsInOrder('Accounts', 'Savings', 'Debts', 'Car loan')).toBeTrue();
      });

      it('chooses an account', () => {
        const [choice] = clickables(LinkTransferModalHelper.renderBody(state(), handlers));

        choice.props.onClick();

        expect(handlers.onChooseAccount).toHaveBeenCalledWith(SAVINGS);
      });

      it('shows a loading notice', () => {
        expect(body(state({ accounts: { groups: null, loading: true, error: null } })).contains('Loading…')).toBeTrue();
      });

      it('shows the account list error instead of loading', () => {
        const page = body(state({
          accounts: {
            groups: null, loading: false, error: { kind: 'transient', message: 'Down', retry: () => undefined },
          },
        }));

        expect(page.contains('Down')).toBeTrue();
        expect(page.contains('Retry')).toBeTrue();
        expect(page.contains('Loading…')).toBeFalse();
      });

      it('shows the empty state', () => {
        expect(body(state({ accounts: { groups: [], loading: false, error: null } })).contains(emptyAccountsText(ACCOUNT)))
          .toBeTrue();
      });
    });

    describe('on the row step', () => {
      it('lists the ledger rows with the reasons of the disabled ones', () => {
        expect(body(rowStep()).containsInOrder(
          'Pick the other side in Savings.',
          'Deposit',
          'Bill',
          'bill payment',
          'Linked',
          'already linked',
          'Wrong',
          'amount doesn&#x27;t match',
        )).toBeTrue();
      });

      it('enables only the eligible row', () => {
        const buttons = clickables(LinkTransferModalHelper.renderBody(rowStep(), handlers));

        expect(buttons.map((button) => button.props.disabled)).toEqual([false, true, true, true]);
      });

      it('disables every row while pending', () => {
        const buttons = clickables(LinkTransferModalHelper.renderBody(rowStep({ pending: true }), handlers));

        expect(buttons.every((button) => button.props.disabled)).toBeTrue();
      });

      it('picks a row', () => {
        const [link] = clickables(LinkTransferModalHelper.renderBody(rowStep(), handlers));

        link.props.onClick();

        expect(handlers.onPick).toHaveBeenCalledWith(ELIGIBLE);
      });

      it('paginates in state', () => {
        const [pagination] = findAll(
          LinkTransferModalHelper.renderBody(rowStep({ page: 2 }), handlers),
          (node) => node.type === BankPagination,
        );

        expect(pagination.props).toEqual(jasmine.objectContaining({
          page: 2, totalPages: 3, onNavigate: handlers.onNavigate,
        }));
        expect(pagination.props.hrefFor(3)).toBe('#/bank/accounts/3');
      });

      it('shows a loading notice', () => {
        expect(body(rowStep({ ledger: null })).contains('Loading…')).toBeTrue();
      });

      it('hides the loading notice behind an error', () => {
        const page = body(rowStep({ ledger: null, error: { kind: 'conflict', message: 'Oops', messages: ['Oops'] } }));

        expect(page.contains('Oops')).toBeTrue();
        expect(page.contains('Loading…')).toBeFalse();
      });

      it('shows the empty state', () => {
        expect(body(rowStep({ ledger: { transactions: [], pagination: { total_pages: 0 } } })).contains(EMPTY_LEDGER_TEXT))
          .toBeTrue();
      });
    });
  });

  describe('.render', () => {
    function footer(overrides) {
      return clickables(LinkTransferModalHelper.render(overrides, handlers))
        .filter((node) => node.props.children === 'Back' || node.props.children === 'Cancel');
    }

    it('renders an open Modal closing through onClose', () => {
      const modal = LinkTransferModalHelper.render(state(), handlers);

      expect(modal.type).toBe(Modal);
      expect(modal.props.show).toBeTrue();
      expect(modal.props.onHide).toBe(handlers.onClose);
    });

    it('renders the body through renderBody', () => {
      spyOn(LinkTransferModalHelper, 'renderBody').and.returnValue('body');

      LinkTransferModalHelper.render(state(), handlers);

      expect(LinkTransferModalHelper.renderBody).toHaveBeenCalledWith(jasmine.objectContaining({ step: 'account' }), handlers);
    });

    it('offers only Cancel on the account step', () => {
      expect(footer(state()).map((node) => node.props.children)).toEqual(['Cancel']);
    });

    it('offers Back and Cancel on the row step', () => {
      const [back, cancel] = footer(rowStep());

      back.props.onClick();
      cancel.props.onClick();

      expect(handlers.onBack).toHaveBeenCalled();
      expect(handlers.onClose).toHaveBeenCalled();
    });

    it('disables the footer while pending', () => {
      expect(footer(rowStep({ pending: true })).every((node) => node.props.disabled)).toBeTrue();
    });
  });
});
