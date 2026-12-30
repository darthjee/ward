// DI tokens for the Pidgey providers wired in `pidgey.module.ts`.
// Kept in their own file (mirroring `mail.tokens.ts`) so consumers can
// `@Inject(...)` them without importing the module.

/**
 * Injection token for the frozen `PidgeyConfig` resolved at boot (or `null`
 * when email is disabled or the configured method is not `pidgey`).
 */
export const PIDGEY_CONFIG = 'PIDGEY_CONFIG';

/**
 * Injection token for the `PidgeyClient` (or `null` when no config was built).
 */
export const PIDGEY_CLIENT = 'PIDGEY_CLIENT';

/**
 * Injection token for the `PidgeyEmailMethod` registered into `MailService`.
 */
export const PIDGEY_EMAIL_METHOD = 'PIDGEY_EMAIL_METHOD';
