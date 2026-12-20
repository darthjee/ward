import 'reflect-metadata';
import { NotFoundException } from '@nestjs/common';
import type { LinkTransferDto } from '../../../src/bank/transfer-links/dto/link-transfer.dto.js';
import { TransferLinksController } from '../../../src/bank/transfer-links/transfer-links.controller.js';
import { CacheClass } from '../../../src/core/cache/cache-class.js';
import { CACHE_CLASS_KEY } from '../../../src/core/cache/cache-policy.decorator.js';
import { MIN_ORG_ROLE_KEY } from '../../../src/core/owner/min-org-role.decorator.js';
import { OrgRole } from '../../../src/core/owner/org-role.js';
import { ORGANIZATION, PERSONAL } from '../../support/bank/account.js';
import { fakeLoader } from '../../support/bank/bank-controllers.js';

const dto = { counterpart_transaction_id: 9 } as LinkTransferDto;

describe('TransferLinksController', () => {
  it('delegates a link with the owner, the parsed ids and the body', async () => {
    const { loader, transfers } = fakeLoader();
    const controller = new TransferLinksController(loader);

    await expect(controller.link(PERSONAL, '3', '5', dto)).resolves.toEqual({ transfer: { id: 4 } });
    await controller.link(ORGANIZATION, '4', '6', dto);

    expect(transfers.link).toHaveBeenNthCalledWith(1, PERSONAL, 3, 5, dto);
    expect(transfers.link).toHaveBeenNthCalledWith(2, ORGANIZATION, 4, 6, dto);
  });

  it('delegates an unlink with the owner and the parsed ids', async () => {
    const { loader, transfers } = fakeLoader();

    await expect(new TransferLinksController(loader).unlink(PERSONAL, '3', '5')).resolves.toBeUndefined();
    expect(transfers.unlink).toHaveBeenCalledWith(PERSONAL, 3, 5);
  });

  it.each([
    ['0', '1'], ['-1', '1'], ['abc', '1'], ['1', '1.5'], ['1', '1e3'], ['1', 'x'],
  ])('answers the uniform 404 for the ids %p / %p', async (accountId, transactionId) => {
    const { loader, services } = fakeLoader();
    const controller = new TransferLinksController(loader);

    await expect(controller.link(PERSONAL, accountId, transactionId, dto)).rejects.toThrow(NotFoundException);
    await expect(controller.unlink(PERSONAL, accountId, transactionId)).rejects.toThrow(NotFoundException);
    expect(services).not.toHaveBeenCalled();
  });

  it.each(['link', 'unlink'] as const)('%s is never cached and needs at least the user role', (name) => {
    const handler = TransferLinksController.prototype[name];

    expect(Reflect.getMetadata(CACHE_CLASS_KEY, handler)).toBe(CacheClass.Never);
    expect(Reflect.getMetadata(MIN_ORG_ROLE_KEY, handler)).toBe(OrgRole.USER);
  });
});
