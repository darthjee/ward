import { ConflictException, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import { IsNull, Not, Repository } from 'typeorm';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { compareOrDummy } from './dummy-digest.js';
import { RefreshToken, RevokedReason } from './entities/refresh-token.entity.js';
import { User, UserStatus } from './entities/user.entity.js';
import { UserRegisteredEvent } from './events/user-registered.event.js';
import { RecoverDto } from './password-recovery/dto/recover.dto.js';
import { ResetPasswordDto } from './password-recovery/dto/reset-password.dto.js';
import { PasswordResetService } from './password-recovery/password-reset.service.js';
import { TokenService, type AuthResult } from './sessions/token.service.js';
import { UserApprovalConfig } from './user-approval.config.js';
import { ErrorCodes } from '../core/http/error-codes.js';

export type { AuthResult };

// Specific error code attached to the `409` thrown when a field's value is taken.
const TAKEN_CODES = { username: ErrorCodes.USERNAME_TAKEN, email: ErrorCodes.EMAIL_TAKEN } as const;

// Message of the `403 USER_DENIED` answered to a denied user's login with the correct password.
export const USER_DENIED_MESSAGE = 'This account has been denied access';

/**
 * Auth module business logic: credential verification, registration,
 * stateless-JWT issuance, and refresh-token rotation. Ported from the old
 * `Authenticator`/`Registrar` (`backend/lib/accounts/`), adapted to NestJS
 * DI and TypeORM repositories. Depends only on injected repositories and
 * services — never reads env vars or global state directly (per
 * `docs/agents/contributing.md`'s DI rule).
 */
@Injectable()
export class AuthService {
  private readonly userRepository: Repository<User>;
  private readonly refreshTokenRepository: Repository<RefreshToken>;
  private readonly tokenService: TokenService;
  private readonly eventEmitter: EventEmitter2;
  private readonly passwordResetService: PasswordResetService;
  private readonly userApprovalConfig: UserApprovalConfig;

  /**
   * @param {Repository<User>} userRepository - The Auth module's user repository.
   * @param {Repository<RefreshToken>} refreshTokenRepository - The refresh-token repository.
   * @param {TokenService} tokenService - Mints login sessions (access-token
   *   JWT, rotating refresh token carrying its session identity) and hashes
   *   refresh tokens for the read paths.
   * @param {EventEmitter2} eventEmitter - Fires the `user.registered` event.
   * @param {PasswordResetService} passwordResetService - The password
   *   recovery/reset flow's business logic, delegated to for `recover`/
   *   `resetPassword`.
   * @param {UserApprovalConfig} userApprovalConfig - Decides the status a new
   *   self-registration is stored with.
   */
  constructor(
    @InjectRepository(User) userRepository: Repository<User>,
    @InjectRepository(RefreshToken) refreshTokenRepository: Repository<RefreshToken>,
      tokenService: TokenService,
      eventEmitter: EventEmitter2,
      passwordResetService: PasswordResetService,
      userApprovalConfig: UserApprovalConfig,
  ) {
    this.userRepository = userRepository;
    this.refreshTokenRepository = refreshTokenRepository;
    this.tokenService = tokenService;
    this.eventEmitter = eventEmitter;
    this.passwordResetService = passwordResetService;
    this.userApprovalConfig = userApprovalConfig;
  }

  /**
   * Registers a new user and immediately logs them in (issues tokens),
   * per the issue's JWT flow ("issued on login/register/refresh"). The user is
   * stored with `UserApprovalConfig#registrationStatus()`; a `pending` user still
   * gets a real session, which the gate blocks until approval.
   * @param {RegisterDto} dto - The registration payload.
   * @returns {Promise<AuthResult>} The created user plus access/refresh tokens.
   * @throws {ConflictException} When the username/email are already taken (`USERNAME_TAKEN`/`EMAIL_TAKEN`).
   */
  async register(dto: RegisterDto): Promise<AuthResult> {
    await this.#assertAvailable(dto.username, dto.email);

    const passwordDigest = await bcrypt.hash(dto.password, 10);
    const user = await this.userRepository.save(
      this.userRepository.create({
        username: dto.username,
        email: dto.email,
        passwordDigest,
        isAdmin: false,
        status: this.userApprovalConfig.registrationStatus(),
      }),
    );

    this.eventEmitter.emit(
      'user.registered',
      new UserRegisteredEvent(user.id, user.username, user.email),
    );

    return this.tokenService.issueTokens(user);
  }

  /**
   * Verifies a username/password pair and issues a fresh token pair. The
   * status is checked only **after** the password, so a wrong password is the
   * same `401` whatever the status; a pending user gets a normal session (which
   * the gate blocks until approval).
   * @param {LoginDto} dto - The login credentials.
   * @returns {Promise<AuthResult>} The authenticated user plus access/refresh tokens.
   * @throws {UnauthorizedException} When the username is unknown or the password is wrong.
   * @throws {ForbiddenException} `USER_DENIED` when the password is correct but the user is denied (no session).
   */
  async login(dto: LoginDto): Promise<AuthResult> {
    const user = await this.#validateCredentials(dto.username, dto.password);

    if (user.status === UserStatus.DENIED) {
      throw new ForbiddenException({ code: ErrorCodes.USER_DENIED, message: USER_DENIED_MESSAGE });
    }

    return this.tokenService.issueTokens(user);
  }

  /**
   * Starts a self-service password recovery. Delegates entirely to
   * `PasswordResetService#recover` — see its doc-comment for the
   * enumeration-safety contract this must uphold.
   * @param {RecoverDto} dto - Carries the email to look up.
   * @returns {Promise<void>} Resolves once the (possible) token/event have
   *   been created, whether or not the email matched an account.
   */
  async recover(dto: RecoverDto): Promise<void> {
    return this.passwordResetService.recover(dto);
  }

  /**
   * Rotates a refresh token within its session, atomically and single-winner
   * (see `TokenService#rotateTokens`). Check order: unknown → `401`; expired →
   * `401`; revoked `rotated` → replay detection (a compromise signal: every
   * active token of the user is revoked with `replay_detected`), then `401`;
   * revoked for any other reason → `401`. Then a denied user's token is
   * revoked with `admin_denied` (only that row, no replay detection) → `401`;
   * a pending user rotates normally.
   * @param {string} refreshToken - The refresh token presented by the client.
   * @returns {Promise<AuthResult>} The user plus the newly issued token pair.
   * @throws {UnauthorizedException} When the token is unknown, expired,
   *   already revoked, belongs to a denied user, or lost a concurrent rotation.
   */
  async refresh(refreshToken: string): Promise<AuthResult> {
    const tokenRow = await this.#findRefreshableToken(refreshToken);
    const user = await this.userRepository.findOneBy({ id: tokenRow.userId });

    if (!user) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (user.status === UserStatus.DENIED) {
      await this.tokenService.revokeToken(tokenRow.id, RevokedReason.ADMIN_DENIED);
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    return this.tokenService.rotateTokens(user, tokenRow);
  }

  /**
   * Ends the presented token's whole session: resolves its `sessionUuid`
   * (whatever the token's own state, so a stale rotated token still works)
   * and revokes every active row of that session with `logout`. Other
   * sessions of the user are untouched; an unknown token does nothing.
   * @param {string} refreshToken - The refresh token identifying the session.
   * @returns {Promise<void>} Resolves once the session has been revoked.
   */
  async logout(refreshToken: string): Promise<void> {
    const tokenHash = this.tokenService.hashToken(refreshToken);
    const tokenRow = await this.refreshTokenRepository.findOneBy({ tokenHash });

    if (!tokenRow) {
      return;
    }

    await this.refreshTokenRepository.update(
      { userId: tokenRow.userId, sessionUuid: tokenRow.sessionUuid, revokedAt: IsNull() },
      { revokedAt: new Date(), revokedReason: RevokedReason.LOGOUT },
    );
  }

  /**
   * Finishes a self-service password recovery: validates the token (via
   * `PasswordResetService#resetPassword`, which throws the uniform
   * rejection error), then revokes every other refresh token belonging to
   * that user, forcing re-login on all of that user's other sessions.
   * @param {ResetPasswordDto} dto - Carries the token and the new password.
   * @returns {Promise<void>} Resolves once the password has been reset and
   *   the user's other sessions revoked.
   * @throws {BadRequestException} When the token is unknown, already used, or expired.
   */
  async resetPassword(dto: ResetPasswordDto): Promise<void> {
    const userId = await this.passwordResetService.resetPassword(dto);

    await this.tokenService.revokeUserTokens(userId, RevokedReason.PASSWORD_RESET);
  }

  /**
   * Checks that a username/email are available for a user to claim,
   * excluding that user's own row (so "changing" a field to its current
   * value never false-positives). Used by `AccountService`; kept separate
   * from `#assertAvailable` for its distinct error messages.
   * @param {number} excludeUserId - Id of the user updating their account, excluded from the lookup.
   * @param {string} [username] - Candidate username, when being changed.
   * @param {string} [email] - Candidate email, when being changed.
   * @returns {Promise<void>} Resolves once the provided values are confirmed available.
   * @throws {ConflictException} `'Username already in use'` (`USERNAME_TAKEN`) or
   *   `'Email already in use'` (`EMAIL_TAKEN`).
   */
  async assertAvailableForUpdate(
    excludeUserId: number,
    username?: string,
    email?: string,
  ): Promise<void> {
    if (username) {
      await this.#assertFieldAvailable('username', username, excludeUserId, 'Username already in use');
    }

    if (email) {
      await this.#assertFieldAvailable('email', email, excludeUserId, 'Email already in use');
    }
  }

  async #assertAvailable(username: string, email: string): Promise<void> {
    const existing = await this.userRepository.findOne({
      where: [{ username }, { email }],
    });

    if (!existing) {
      return;
    }

    const field = existing.username === username ? 'username' : 'email';
    throw new ConflictException({ code: TAKEN_CODES[field], message: `${field} is not available` });
  }

  async #assertFieldAvailable(
    field: 'username' | 'email',
    value: string,
    excludeUserId: number,
    message: string,
  ): Promise<void> {
    const existing = await this.userRepository.findOne({
      where: { [field]: value, id: Not(excludeUserId) },
    });

    if (existing) {
      throw new ConflictException({ code: TAKEN_CODES[field], message });
    }
  }

  async #findRefreshableToken(refreshToken: string): Promise<RefreshToken> {
    const tokenHash = this.tokenService.hashToken(refreshToken);
    const tokenRow = await this.refreshTokenRepository.findOneBy({ tokenHash });

    if (!tokenRow || tokenRow.expiresAt < new Date()) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    if (tokenRow.revokedAt) {
      if (tokenRow.revokedReason === RevokedReason.ROTATED) {
        await this.tokenService.revokeUserTokens(tokenRow.userId, RevokedReason.REPLAY_DETECTED);
      }

      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    return tokenRow;
  }

  async #validateCredentials(username: string, password: string): Promise<User> {
    const user = await this.userRepository.findOneBy({ username });
    const valid = await compareOrDummy(password, user?.passwordDigest);

    if (!user || !valid) {
      throw new UnauthorizedException('Invalid username or password');
    }

    return user;
  }
}
