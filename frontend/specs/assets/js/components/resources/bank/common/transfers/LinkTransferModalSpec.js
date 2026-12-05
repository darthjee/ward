import React from 'react';
import LinkTransferModal, {
  LinkTransferPicker,
} from '../../../../../../../../assets/js/components/resources/bank/common/transfers/LinkTransferModal.jsx';
import LinkTransferModalHelper from '../../../../../../../../assets/js/components/resources/bank/common/transfers/helpers/LinkTransferModalHelper.jsx';
import { renderedOutput } from '../../../../../../../support/renderedOutput.js';

const PROPS = {
  context: { kind: 'personal' },
  account: { id: 3, currency: 'BRL' },
  row: { id: 7, amount: '-100.00' },
  onClose: () => undefined,
  onLinked: () => undefined,
};

describe('LinkTransferModal', () => {
  it('renders nothing without a row', () => {
    expect(LinkTransferModal({ ...PROPS, row: null })).toBeNull();
  });

  it('mounts a picker keyed by the row', () => {
    const element = LinkTransferModal(PROPS);

    expect(element.type).toBe(LinkTransferPicker);
    expect(element.key).toBe('7');
    expect(element.props).toEqual(PROPS);
  });

  it('renders the helper with the picker state', () => {
    spyOn(LinkTransferModalHelper, 'render').and.returnValue(React.createElement('div', null, 'picker'));

    const page = renderedOutput(React.createElement(LinkTransferModal, PROPS));

    expect(page.contains('picker')).toBeTrue();
    expect(LinkTransferModalHelper.render).toHaveBeenCalledWith(
      jasmine.objectContaining({ step: 'account', account: PROPS.account, row: PROPS.row }),
      jasmine.objectContaining({ onPick: jasmine.any(Function), onClose: jasmine.any(Function) }),
    );
  });
});
