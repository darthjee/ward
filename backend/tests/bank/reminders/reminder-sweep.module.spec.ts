import { Global, Module, type INestApplicationContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ModulesContainer, NestFactory } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { JwtModule } from '@nestjs/jwt';
import { getDataSourceToken } from '@nestjs/typeorm';
import { AuthModule } from '../../../src/auth/auth.module.js';
import { AuthService } from '../../../src/auth/auth.service.js';
import { BankRoutesModule } from '../../../src/bank/bank-routes.module.js';
import { ReminderSweepLoader } from '../../../src/bank/reminders/reminder-sweep.loader.js';
import { LoggingModule } from '../../../src/core/logging/logging.module.js';
import { MailModule } from '../../../src/mail/mail.module.js';
import { MailService } from '../../../src/mail/mail.service.js';

// The lazy sweep module against the real, booted `AuthModule` and `MailModule`: it must reuse
// them (a second `MailService` would miss methods registered at boot), not build copies.

const values: Record<string, string> = { WARD_LOG_LEVEL: 'error', WARD_SECRET_KEY: 'test-secret' };
const dataSource = { entityMetadatas: [], options: { type: 'mysql' }, getRepository: () => ({}) };

@Global()
@Module({
  providers: [
    { provide: getDataSourceToken(), useValue: dataSource },
    { provide: ConfigService, useValue: { get: (key: string, fallback?: unknown) => values[key] ?? fallback } },
  ],
  exports: [getDataSourceToken(), ConfigService],
})
class FakeInfrastructureModule {}

@Module({
  imports: [
    FakeInfrastructureModule,
    EventEmitterModule.forRoot(),
    JwtModule.register({ global: true, secret: 'test-secret' }),
    LoggingModule,
    AuthModule,
    MailModule,
    BankRoutesModule,
  ],
})
class HostModule {}

describe('BankReminderSweepModule', () => {
  let app: INestApplicationContext;

  beforeAll(async () => {
    app = await NestFactory.createApplicationContext(HostModule, { logger: false, abortOnError: false });
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  it('reuses the booted AuthModule and MailModule', async () => {
    const service = await app.get(ReminderSweepLoader, { strict: false }).service();
    const { mailer } = service as unknown as { mailer: { auth: AuthService; mail: MailService } };
    const count = (metatype: unknown): number =>
      [...app.get(ModulesContainer).values()].filter((moduleRef) => moduleRef.metatype === metatype).length;

    expect(count(AuthModule)).toBe(1);
    expect(count(MailModule)).toBe(1);
    expect(mailer.auth).toBe(app.get(AuthService, { strict: false }));
    expect(mailer.mail).toBe(app.get(MailService, { strict: false }));
  });
});
