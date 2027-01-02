// Jest itself always runs as CommonJS regardless of this package's
// "type": "module" — `@swc/jest` compiles each test/source `.ts` file (and
// the `.js` files of the ESM-only dependencies listed below) to CommonJS for
// Jest's runtime (NestJS's own recommended Jest/SWC setup;
// unlike `ts-jest`, it isn't affected by `tsconfig.json`'s NodeNext module
// setting or by `package.json`'s "type": "module"), and `moduleNameMapper`
// strips the explicit `.js` extensions our NodeNext-style source imports
// use (e.g. `./auth.service.js`) so Jest resolves them back to the `.ts`
// source files.
/** @type {import('jest').Config} */
const config = {
  rootDir: '.',
  // Specs live only under `tests/` (see `testMatch`); `src` stays a root so
  // that coverage also lists source files no spec touches.
  roots: ['src', 'tests'],
  testEnvironment: 'node',
  // CI containers can report the host's CPUs rather than their own quota, so Jest would start
  // far more workers than the container can run. Locally Jest picks the count itself.
  ...(process.env.CI ? { maxWorkers: 3 } : {}),
  // The first request of an e2e spec loads the lazy module (transforming its sources), which
  // overruns Jest's default 5 s on a busy machine.
  testTimeout: 30_000,
  moduleFileExtensions: ['js', 'json', 'ts'],
  testMatch: ['<rootDir>/tests/**/*.{spec,e2e-spec}.ts'],
  transform: {
    '^.+\\.ts$': [
      '@swc/jest',
      {
        jsc: {
          parser: { syntax: 'typescript', decorators: true },
          transform: { legacyDecorator: true, decoratorMetadata: true },
          target: 'es2022',
        },
        module: { type: 'commonjs' },
      },
    ],
    '^.+\\.js$': ['@swc/jest', { jsc: { target: 'es2022' }, module: { type: 'commonjs' } }],
  },
  // `pidgey-client` is ESM-only, so unlike the rest of `node_modules` it has to
  // be transformed (by the `.js` entry above) before Jest can load it.
  transformIgnorePatterns: ['/node_modules/(?!pidgey-client/)'],
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  collectCoverageFrom: [
    'src/**/*.(t|j)s',
    // Bootstrap/wiring and TypeORM migrations are exercised by booting the
    // app, by `yarn migration:run`/`migration:revert` against a real
    // database and by the MySQL-backed `yarn test:integration` suite (see
    // docs/agents/architecture/backend.md), not by unit
    // tests — excluded here the same way `nest new`'s default Jest config
    // excludes `src/main.ts`.
    '!src/main.ts',
    '!src/app.module.ts',
    '!src/mail/mail.module.ts',
    '!src/database/**',
  ],
  coverageDirectory: 'coverage',
};

export default config;
