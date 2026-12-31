import type { INestApplication } from '@nestjs/common';
import { CONTEXTS } from '../../support/bank/bank-e2e.js';
import { ALICE, base, buildBankTestApp, send, withoutTimestamp } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { ownerKeysIn, seedOrgRoles } from '../../support/bank/owner-matrix.js';
import { transactionPath, transferLinkE2e } from '../../support/bank/transfer-links/transfer-links-e2e.js';
import { errorBody } from '../../support/bank/transfers/transfers-e2e.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/transactions/bill-link.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-bill-link.query.js'));
jest.mock('../../../src/bank/transactions/payment-generated.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-payment-generated.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// `POST` / `DELETE .../transactions/:id/transfer.json`: linking and unlinking two existing rows. The
// rejections live in `transfer-links.rejections.e2e-spec.ts`, the owner matrix in
// `transfer-links.owner-matrix.e2e-spec.ts`.

describe('bank transfer link routes (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;
  let seedMembership: Awaited<ReturnType<typeof buildBankTestApp>>['seedMembership'];

  const { link, unlink, stored, archive, pair, tick } = transferLinkE2e(() => app, () => repos);

  beforeAll(async () => {
    ({ app, repos, seedMembership } = await buildBankTestApp());
    seedOrgRoles(seedMembership);
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('%s', (_context, orgId) => {
    it('links two rows as a transfer (201, never cached, owner prefix invalidated)', async () => {
      const { source, destination, out, into } = await pair(orgId);

      const response = await link(orgId, source.id, out, into).expect(201);

      const { id, source: sent, destination: received } = response.body.transfer;
      expect(sent).toMatchObject({
        id: out,
        amount: '-150.00',
        payment_generated: false,
        transfer: { id, counterpart: { transaction_id: into, account_id: destination.id, account_name: destination.name, cleared: false } },
      });
      expect(received).toMatchObject({
        id: into, amount: '150.00', transfer: { id, counterpart: { transaction_id: out, account_id: source.id } },
      });
      expect(response.headers['x-skip-cache']).toBe('true');
      expect(response.headers['x-cache-invalidate']).toBe(base(orgId));
      expect(ownerKeysIn(response.body)).toEqual([]);
      expect([stored(out).transferId, stored(into).transferId]).toEqual([id, id]);
    });

    it('names the negative row the source when linking from the positive row', async () => {
      const { destination, out, into } = await pair(orgId);

      const response = await link(orgId, destination.id, into, out).expect(201);

      expect(response.body.transfer.source.id).toBe(out);
      expect(response.body.transfer.destination.id).toBe(into);
    });

    it('unlinks from either side (204, empty body), deleting the transfer row', async () => {
      const { source, destination, out, into } = await pair(orgId);
      const { transfer } = (await link(orgId, source.id, out, into).expect(201)).body;

      const response = await unlink(orgId, destination.id, into).expect(204);

      expect(response.text).toBe('');
      expect(response.headers['x-skip-cache']).toBe('true');
      expect(response.headers['x-cache-invalidate']).toBe(base(orgId));
      expect([stored(out).transferId, stored(into).transferId]).toEqual([null, null]);
      expect(repos.transfers.rows.map((candidate) => candidate.id)).not.toContain(transfer.id);
      const ledger = (await send(app, 'get', `${base(orgId)}/accounts/${source.id}/transactions.json`, ALICE).expect(200)).body;
      expect(ledger.transactions.find((candidate: { id: number }) => candidate.id === out)).toMatchObject({ transfer: null });
    });

    it('mirrors a PATCH amount only while linked', async () => {
      const { source, out, into } = await pair(orgId);
      await link(orgId, source.id, out, into).expect(201);

      await send(app, 'patch', transactionPath(orgId, source.id, out), ALICE, { amount: '-200.00' }).expect(200);
      expect(stored(into).amount).toBe(20000n);

      await unlink(orgId, source.id, out).expect(204);
      await send(app, 'patch', transactionPath(orgId, source.id, out), ALICE, { amount: '-300.00' }).expect(200);

      expect(stored(out).amount).toBe(-30000n);
      expect(stored(into).amount).toBe(20000n);
    });

    it.each([
      ['the source cleared', [['source', true]]],
      ['the destination cleared', [['destination', true]]],
      ['both cleared', [['source', true], ['destination', true]]],
      ['both open-ticked', [['source', false], ['destination', false]]],
    ] as const)('links and unlinks with %s, keeping the ticks', async (_label, ticks) => {
      const p = await pair(orgId);
      const rowOf = { source: p.out, destination: p.into };
      const statements = new Map<number, number>();
      for (const [side, finished] of ticks) statements.set(rowOf[side], await tick(p[side].id, rowOf[side], finished));

      await link(orgId, p.source.id, p.out, p.into).expect(201);
      await unlink(orgId, p.source.id, p.out).expect(204);

      for (const [id, statement] of statements) expect(stored(id).reconciliationId).toBe(statement);
    });

    it('applies the pair rule to a cleared counterpart once linked', async () => {
      const { source, destination, out, into } = await pair(orgId);
      await tick(destination.id, into, true);
      await link(orgId, source.id, out, into).expect(201);

      const response = await send(app, 'patch', transactionPath(orgId, source.id, out), ALICE, { amount: '-1.00' }).expect(409);

      expect(withoutTimestamp(response)).toEqual(errorBody('TRANSFER_COUNTERPART_CLEARED', 409));
    });

    it('unlinks on archived accounts', async () => {
      const { source, destination, out, into } = await pair(orgId);
      await link(orgId, source.id, out, into).expect(201);
      await archive(orgId, source.id);
      await archive(orgId, destination.id);

      await unlink(orgId, source.id, out).expect(204);
    });
  });
});
