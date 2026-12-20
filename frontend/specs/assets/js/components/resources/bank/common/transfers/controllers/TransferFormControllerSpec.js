import TransferFormController, {
  initialTransferForm, validateTransfer,
} from '../../../../../../../../../assets/js/components/resources/bank/common/transfers/controllers/TransferFormController.js';
import BankClient from '../../../../../../../../../assets/js/client/bank/BankClient.js';
import ApiError from '../../../../../../../../../assets/js/client/api/ApiError.js';
import { PERMISSION_DENIED_MESSAGE } from '../../../../../../../../../assets/js/components/common/PermissionDenied.jsx';
import sessionExpiredError from '../../../../../../../../support/sessionExpiredError.js';
import { flushMicrotasks } from '../../../../../../../../support/flushMicrotasks.js';

const CONTEXT = { kind: 'organization', orgId: 5 };
const ACCOUNT = { id: 3, currency: 'BRL' };
const NOW = new Date(2026, 2, 15);
const VALUES = {
  destination_account_id: '4', amount: '10,50', date: '2026-03-15', description: '  Rent  ', notes: '   ',
};

describe('TransferFormController', () => {
  describe('initialTransferForm', () => {
    it('is closed, empty and dated today', () => {
      expect(initialTransferForm('2026-03-15')).toEqual({
        open: false,
        values: {
          destination_account_id: '', amount: '', date: '2026-03-15', description: '', notes: '',
        },
        errors: {},
        pending: false,
        error: null,
      });
    });
  });

  describe('validateTransfer', () => {
    function errorsOf(attrs) {
      return validateTransfer({ ...VALUES, ...attrs }, ACCOUNT, NOW).errors;
    }

    it('builds the body, keeping description and notes as typed', () => {
      expect(validateTransfer(VALUES, ACCOUNT, NOW)).toEqual({
        errors: {},
        body: {
          destination_account_id: 4, amount: '10.50', date: '2026-03-15', description: '  Rent  ', notes: '   ',
        },
      });
    });

    [
      ['a missing destination', { destination_account_id: '' }, 'destination_account_id', 'Choose a destination account'],
      ['a zero amount', { amount: '0' }, 'amount', 'The amount must not be zero.'],
      ['a negative amount', { amount: '-1' }, 'amount', 'Enter a positive amount.'],
      ['too many decimals', { amount: '1.001' }, 'amount', 'Use at most 2 decimal places.'],
      ['a missing date', { date: '' }, 'date', 'Date is required'],
      ['a future date', { date: '2026-03-16' }, 'date', 'Date cannot be in the future'],
      ['a long description', { description: 'a'.repeat(256) }, 'description', 'Description must be at most 255 characters'],
    ].forEach(([label, attrs, field, message]) => {
      it(`rejects ${label}`, () => {
        expect(errorsOf(attrs)).toEqual({ [field]: message });
        expect(validateTransfer({ ...VALUES, ...attrs }, ACCOUNT, NOW).body).toBeNull();
      });
    });

    it('does not count surrounding spaces in the description length', () => {
      expect(errorsOf({ description: `  ${'a'.repeat(255)}  ` })).toEqual({});
    });
  });

  describe('submit', () => {
    let state;
    let update;
    let reload;
    let reloadDestinations;
    let client;
    let controller;

    beforeEach(() => {
      state = { ...initialTransferForm('2026-03-15'), open: true, values: VALUES };
      update = jasmine.createSpy('update').and.callFake((patch) => {
        state = { ...state, ...patch };
      });
      reload = jasmine.createSpy('reload');
      reloadDestinations = jasmine.createSpy('reloadDestinations');
      client = { createTransfer: jasmine.createSpy('createTransfer').and.resolveTo({ transfer: { id: 1 } }) };
      controller = new TransferFormController({
        context: CONTEXT, account: ACCOUNT, update, reload, reloadDestinations, client,
      });
    });

    async function failWith(error) {
      client.createTransfer.and.rejectWith(error);
      await controller.submit(VALUES, NOW);
    }

    it('defaults to the bank client', () => {
      expect(new TransferFormController({}).client).toBe(BankClient);
    });

    it('shows the validation errors without posting', async () => {
      await controller.submit({ ...VALUES, destination_account_id: '' }, NOW);

      expect(state.errors).toEqual({ destination_account_id: 'Choose a destination account' });
      expect(client.createTransfer).not.toHaveBeenCalled();
    });

    it('posts the transfer out of the account, pending meanwhile', async () => {
      const running = controller.submit(VALUES, NOW);

      expect(state.pending).toBeTrue();
      await running;
      expect(client.createTransfer).toHaveBeenCalledWith(CONTEXT, 3, {
        destination_account_id: 4, amount: '10.50', date: '2026-03-15', description: '  Rent  ', notes: '   ',
      });
    });

    it('closes and resets the form, then reloads', async () => {
      await controller.submit(VALUES, NOW);

      expect(state).toEqual(initialTransferForm());
      expect(reload).toHaveBeenCalledTimes(1);
    });

    it('only stops pending when the response is empty (expired session)', async () => {
      client.createTransfer.and.resolveTo(undefined);
      await controller.submit(VALUES, NOW);

      expect(state.pending).toBeFalse();
      expect(state.open).toBeTrue();
      expect(reload).not.toHaveBeenCalled();
    });

    [
      ['TRANSFER_SAME_ACCOUNT', 'Choose a different account'],
      ['CURRENCY_MISMATCH', 'The destination must use BRL'],
    ].forEach(([code, message]) => {
      it(`places ${code} on the destination, keeping the values`, async () => {
        await failWith(new ApiError(422, 'nope', code));

        expect(state.errors).toEqual({ destination_account_id: message });
        expect(state.values).toEqual(VALUES);
        expect(state.pending).toBeFalse();
        expect(state.error).toBeNull();
        expect(reloadDestinations).not.toHaveBeenCalled();
      });
    });

    it('clears the destination and reloads the list on ACCOUNT_NOT_FOUND', async () => {
      await failWith(new ApiError(422, 'nope', 'ACCOUNT_NOT_FOUND'));

      expect(state.errors).toEqual({ destination_account_id: 'Account not available' });
      expect(state.values).toEqual({ ...VALUES, destination_account_id: '' });
      expect(reloadDestinations).toHaveBeenCalledTimes(1);
      expect(reload).not.toHaveBeenCalled();
    });

    it('alerts and reloads the page on ACCOUNT_ARCHIVED', async () => {
      await failWith(new ApiError(409, 'nope', 'ACCOUNT_ARCHIVED'));

      expect(state.error.messages).toEqual(['This account is archived']);
      expect(state.error.kind).toBe('conflict');
      expect(reload).toHaveBeenCalledTimes(1);
    });

    it('shows a 400 on the form alert with the server messages', async () => {
      await failWith(new ApiError(400, 'Bad', 'VALIDATION_FAILED', ['amount is bad']));

      expect(state.error.messages).toEqual(['amount is bad']);
      expect(state.values).toEqual(VALUES);
    });

    it('shows the permission message on a 403', async () => {
      await failWith(new ApiError(403, 'Forbidden'));

      expect(state.error.message).toBe(PERMISSION_DENIED_MESSAGE);
      expect(state.error.retry).toBeUndefined();
    });

    it('offers a retry on a transient failure', async () => {
      await failWith(new ApiError(500, 'Boom'));
      client.createTransfer.and.resolveTo({ transfer: { id: 1 } });
      state.error.retry();
      await flushMicrotasks();

      expect(client.createTransfer).toHaveBeenCalledTimes(2);
    });

    it('is silent on an expired session', async () => {
      await failWith(sessionExpiredError());

      expect(state.pending).toBeFalse();
      expect(state.error).toBeNull();
      expect(state.errors).toEqual({});
    });
  });
});
