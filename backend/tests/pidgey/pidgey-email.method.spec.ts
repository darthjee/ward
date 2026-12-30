import { PidgeyError, type PidgeyClient } from 'pidgey-client';
import type { EmailMethodMessage } from '../../src/mail/mail.method.js';
import { PidgeyEmailMethod } from '../../src/pidgey/pidgey-email.method.js';

const NOT_CONFIGURED = 'mail: pidgey method is not configured';
const UNKNOWN_FAILURE = 'mail: pidgey send failed: UNKNOWN (possiblySent true)';

function fakeClient() {
  const send = jest.fn().mockResolvedValue({ replayed: false });

  return { send, client: { send } as Pick<PidgeyClient, 'send'> };
}

function message(overrides: Partial<EmailMethodMessage> = {}): EmailMethodMessage {
  return {
    from: 'sender@example.com',
    to: 'user@example.com',
    subject: 'Password recovery',
    text: 'plain body',
    html: '<p>html body</p>',
    ...overrides,
  };
}

async function failureOf(error: unknown): Promise<Error> {
  const { send, client } = fakeClient();
  send.mockRejectedValue(error);

  return captureError(new PidgeyEmailMethod(client).deliver(message()));
}

async function captureError(promise: Promise<unknown>): Promise<Error> {
  try {
    await promise;
  } catch (error) {
    return error as Error;
  }

  throw new Error('expected the promise to reject');
}

describe('PidgeyEmailMethod', () => {
  describe('payload', () => {
    it('forwards to, subject, text and html in a single call, without from', async () => {
      const { send, client } = fakeClient();

      await new PidgeyEmailMethod(client).deliver(message());

      expect(send).toHaveBeenCalledTimes(1);
      expect(send.mock.calls[0]).toStrictEqual([
        {
          to: 'user@example.com',
          subject: 'Password recovery',
          text: 'plain body',
          html: '<p>html body</p>',
        },
      ]);
    });

    it('adds integration to the payload when set', async () => {
      const { send, client } = fakeClient();

      await new PidgeyEmailMethod(client, 'my-integration').deliver(message());

      expect(send.mock.calls[0]).toStrictEqual([
        {
          to: 'user@example.com',
          subject: 'Password recovery',
          text: 'plain body',
          html: '<p>html body</p>',
          integration: 'my-integration',
        },
      ]);
    });

    it('has no integration key at all when it is null', async () => {
      const { send, client } = fakeClient();

      await new PidgeyEmailMethod(client, null).deliver(message());

      expect(send.mock.calls[0]).toStrictEqual([
        {
          to: 'user@example.com',
          subject: 'Password recovery',
          text: 'plain body',
          html: '<p>html body</p>',
        },
      ]);
    });

    it('still does not forward from when integration is set', async () => {
      const { send, client } = fakeClient();

      await new PidgeyEmailMethod(client, 'my-integration').deliver(message());

      expect(send.mock.calls[0][0]).not.toHaveProperty('from');
    });

    it('omits html when it is undefined', async () => {
      const { send, client } = fakeClient();

      await new PidgeyEmailMethod(client).deliver(message({ html: undefined }));

      expect(Object.keys(send.mock.calls[0][0])).toEqual(['to', 'subject', 'text']);
    });

    it('passes an empty html through unchanged', async () => {
      const { send, client } = fakeClient();

      await new PidgeyEmailMethod(client).deliver(message({ html: '' }));

      expect(send.mock.calls[0][0]).toHaveProperty('html', '');
    });

    it('does not validate an empty body locally', async () => {
      const { send, client } = fakeClient();

      await new PidgeyEmailMethod(client).deliver(message({ text: '', html: undefined }));

      expect(send.mock.calls[0][0]).toStrictEqual({
        to: 'user@example.com',
        subject: 'Password recovery',
        text: '',
      });
    });
  });

  describe('successful send', () => {
    it.each([
      ['a fresh send', { id: 'abc', replayed: false }],
      ['a replayed send', { id: 'abc', replayed: true }],
    ])('resolves an empty result for %s', async (_label, sendResult) => {
      const { send, client } = fakeClient();
      send.mockResolvedValue(sendResult);

      await expect(new PidgeyEmailMethod(client).deliver(message())).resolves.toStrictEqual({});
    });
  });

  describe('when the client is null', () => {
    it.each([
      ['a valid message', message()],
      ['an invalid message', message({ to: '', subject: '', text: '', html: undefined })],
    ])('throws the not-configured error for %s', async (_label, mail) => {
      const error = await captureError(new PidgeyEmailMethod(null).deliver(mail));

      expect(error.message).toBe(NOT_CONFIGURED);
    });

    it('throws before reading the message', async () => {
      const unreadable = new Proxy(message(), {
        get: () => {
          throw new Error('message was read');
        },
      });

      const error = await captureError(new PidgeyEmailMethod(null).deliver(unreadable));

      expect(error.message).toBe(NOT_CONFIGURED);
    });
  });

  describe('failure mapping', () => {
    it('includes the status when the error has one', async () => {
      const error = await failureOf(
        new PidgeyError('boom', { code: 'NO_SMTP_CONNECTION', statusCode: 409, possiblySent: false }),
      );

      expect(error.message).toBe('mail: pidgey send failed: NO_SMTP_CONNECTION (status 409, possiblySent false)');
    });

    it('maps an UNKNOWN_INTEGRATION failure without echoing the slug', async () => {
      const { send, client } = fakeClient();
      send.mockRejectedValue(
        new PidgeyError('boom', { code: 'UNKNOWN_INTEGRATION', statusCode: 422, possiblySent: false }),
      );

      const error = await captureError(new PidgeyEmailMethod(client, 'my-integration').deliver(message()));

      expect(error.message).toBe('mail: pidgey send failed: UNKNOWN_INTEGRATION (status 422, possiblySent false)');
      expect(error.message).not.toContain('my-integration');
    });

    it('omits the status when the error has none', async () => {
      const error = await failureOf(new PidgeyError('boom', { code: 'NETWORK_ERROR', possiblySent: true }));

      expect(error.message).toBe('mail: pidgey send failed: NETWORK_ERROR (possiblySent true)');
    });

    it.each([false, true])('reports possiblySent %s', async (possiblySent) => {
      const error = await failureOf(new PidgeyError('boom', { code: 'ABORTED', possiblySent }));

      expect(error.message).toBe(`mail: pidgey send failed: ABORTED (possiblySent ${possiblySent})`);
    });

    it('reports UNKNOWN when the code is absent', async () => {
      const error = await failureOf(new PidgeyError('boom', { possiblySent: false }));

      expect(error.message).toBe('mail: pidgey send failed: UNKNOWN (possiblySent false)');
    });

    it.each([
      ['free text', 'user@example.com rejected'],
      ['lower case', 'network_error'],
      ['too long', 'A'.repeat(65)],
    ])('reports UNKNOWN for a code that is %s, keeping the rest', async (_label, code) => {
      const error = await failureOf(new PidgeyError('boom', { code, statusCode: 502, possiblySent: true }));

      expect(error.message).toBe('mail: pidgey send failed: UNKNOWN (status 502, possiblySent true)');
    });

    it.each(['SOME_FUTURE_CODE', 'A'.repeat(64)])('echoes the well-shaped code %s', async (code) => {
      const error = await failureOf(new PidgeyError('boom', { code, possiblySent: false }));

      expect(error.message).toBe(`mail: pidgey send failed: ${code} (possiblySent false)`);
    });

    it.each([
      ['a TypeError', new TypeError('user@example.com is not a function')],
      ['a thrown string', 'user@example.com'],
      ['a thrown null', null],
    ])('maps %s to UNKNOWN with possiblySent true', async (_label, thrown) => {
      const error = await failureOf(thrown);

      expect(error.message).toBe(UNKNOWN_FAILURE);
    });

    it('maps a synchronous throw like a rejection', async () => {
      const { send, client } = fakeClient();
      send.mockImplementation(() => {
        throw new PidgeyError('boom', { code: 'CLIENT_CONFIGURATION', possiblySent: false });
      });

      const error = await captureError(new PidgeyEmailMethod(client).deliver(message()));

      expect(error.message).toBe('mail: pidgey send failed: CLIENT_CONFIGURATION (possiblySent false)');
    });
  });

  describe('redaction', () => {
    const markers = [
      'secret-token',
      'user@example.com',
      'Password recovery',
      'message-marker',
      'details-marker',
      'body-marker',
      'smtp-marker',
      'cause-marker',
    ];

    function leakyError(): PidgeyError {
      const leak = (marker: string) => `${marker} secret-token user@example.com Password recovery`;
      const error = new PidgeyError(leak('message-marker'), {
        code: 'SMTP_ERROR',
        statusCode: 502,
        details: [leak('details-marker')],
        smtp: { code: 550, response: leak('smtp-marker') } as never,
        possiblySent: false,
        body: leak('body-marker'),
      });
      error.cause = new Error(leak('cause-marker'));

      return error;
    }

    it('exposes only the code, the status and possiblySent', async () => {
      const original = leakyError();

      const error = await failureOf(original);

      expect(error).not.toBe(original);
      expect(error.message).toBe('mail: pidgey send failed: SMTP_ERROR (status 502, possiblySent false)');
      markers.forEach((marker) => {
        expect(error.message).not.toContain(marker);
        expect(error.stack).not.toContain(marker);
      });
    });

    it('attaches no cause to the thrown error', async () => {
      const error = await failureOf(leakyError());

      expect('cause' in error).toBe(false);
      expect(Object.keys(error)).toEqual([]);
    });
  });
});
