import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { TRANSFER_SWEEP_CONFIG, type TransferSweepConfig } from './transfer-sweep.config.js';
import { checkSweepSecret } from '../sweep-secret.js';

/**
 * Protects the scheduled-transfer sweep with its own shared secret, compared in constant time. A
 * missing or wrong header, or an unset secret, answers the uniform 404 before the handler, so
 * nothing lazy is loaded.
 */
@Injectable()
export class TransferScheduleSweepGuard implements CanActivate {
  private readonly config: TransferSweepConfig;

  /**
   * @param {TransferSweepConfig} config - Holds the expected secret.
   */
  constructor(@Inject(TRANSFER_SWEEP_CONFIG) config: TransferSweepConfig) {
    this.config = config;
  }

  /**
   * @param {ExecutionContext} context - The current request's execution context.
   * @returns {boolean} `true` for the right secret.
   * @throws {NotFoundException} Otherwise.
   */
  canActivate(context: ExecutionContext): boolean {
    return checkSweepSecret(context, this.config.secret);
  }
}
