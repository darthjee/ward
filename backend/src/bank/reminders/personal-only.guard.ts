import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { ownerNotFound } from '../../core/validation/parse-id.js';

/**
 * Answers the uniform 404 to every organization-context request, member or not. A guard (not a
 * handler check) so it runs before the body pipes: an invalid body also gets the 404. It relies
 * on the global `OwnerContextGuard` having resolved `request.ownerContext`.
 */
@Injectable()
export class PersonalOnlyGuard implements CanActivate {
  /**
   * @param {ExecutionContext} context - The current request's execution context.
   * @returns {boolean} `true` for a personal request.
   * @throws {NotFoundException} For any other owner context.
   */
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();

    if (request.ownerContext?.kind !== 'user') {
      throw ownerNotFound();
    }

    return true;
  }
}
