import 'reflect-metadata';
import { NotFoundException } from '@nestjs/common';
import type { CreateTransferDto } from '../../../src/bank/transfers/dto/create-transfer.dto.js';
import { TransfersController } from '../../../src/bank/transfers/transfers.controller.js';
import { CacheClass } from '../../../src/core/cache/cache-class.js';
import { CACHE_CLASS_KEY } from '../../../src/core/cache/cache-policy.decorator.js';
import { MIN_ORG_ROLE_KEY } from '../../../src/core/owner/min-org-role.decorator.js';
import { OrgRole } from '../../../src/core/owner/org-role.js';
import { ORGANIZATION, PERSONAL } from '../../support/bank/account.js';
import { fakeLoader } from '../../support/bank/bank-controllers.js';

describe('TransfersController', () => {
  it('delegates with the owner, the parsed source id and the body', async () => {
    const { loader, transfers } = fakeLoader();
    const controller = new TransfersController(loader);
    const dto = { amount: '1' } as CreateTransferDto;

    await controller.create(PERSONAL, '3', dto);
    await controller.create(ORGANIZATION, '4', dto);

    expect(transfers.create).toHaveBeenNthCalledWith(1, PERSONAL, 3, dto);
    expect(transfers.create).toHaveBeenNthCalledWith(2, ORGANIZATION, 4, dto);
  });

  it.each(['0', '-1', 'abc', '1.5', '1e3'])('answers the uniform 404 for the id %p', async (id) => {
    const { loader, services } = fakeLoader();

    await expect(new TransfersController(loader).create(PERSONAL, id, {} as CreateTransferDto)).rejects.toThrow(NotFoundException);
    expect(services).not.toHaveBeenCalled();
  });

  it('is never cached and needs at least the user role', () => {
    const handler = TransfersController.prototype.create;

    expect(Reflect.getMetadata(CACHE_CLASS_KEY, handler)).toBe(CacheClass.Never);
    expect(Reflect.getMetadata(MIN_ORG_ROLE_KEY, handler)).toBe(OrgRole.USER);
  });
});
