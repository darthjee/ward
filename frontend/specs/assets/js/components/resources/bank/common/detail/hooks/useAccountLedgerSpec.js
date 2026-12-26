import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import useAccountLedger from '../../../../../../../../../assets/js/components/resources/bank/common/detail/hooks/useAccountLedger.js';

describe('useAccountLedger', () => {
  it('starts loading, with a reload function', () => {
    let result;
    const Probe = () => {
      result = useAccountLedger({ kind: 'personal' }, '12', 1);
      return null;
    };

    renderToStaticMarkup(React.createElement(Probe));

    expect(result).toEqual(jasmine.objectContaining({
      data: null, loadError: null, notFound: false, attempt: 0,
    }));
    expect(() => result.reload()).not.toThrow();
  });
});
