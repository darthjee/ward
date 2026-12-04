# Add the shared harness
Create `backend/src/bank/tests/support/account-type-e2e.ts` with the API described in
[../backend.md](../backend.md#final-harness-api). Port the bodies verbatim from the existing
blocks (debt spec is a good reference; compare against the other two for divergences):

- Private `uniqueName(label)` — same implementation as in the specs.
- Exported types: `Method`, `Body`, `AccountRoute` (the route tuple), and the three options
  interfaces (`Uniform404Options`, `CachingOptions`, `RequestLoggingOptions`).
- `describeUniform404(opts)` → `describe('uniform 404', ...)`:
  - `beforeAll`: build `fixtures` via `opts.create(null)`, `opts.create(ALICE_ORG)`,
    `opts.create(null, {}, BOB)`, `opts.create(BOB_ORG, {}, BOB)` cast `as OwnerFixtures`;
    `reference = withoutTimestamp(await send(app, 'get', '/bank/accounts/999999.json', ALICE).expect(404))`.
  - `it('has the standard not-found body')`.
  - `describe.each(opts.routes)('%s', ...)` with
    `it.each(NOT_FOUND_CASES.map(c => [c.label, c]))('answers the identical 404 for %s', ...)`.
  - `it(\`answers the identical 404 on the ${opts.label} list and create for a non-member :orgId\`)`
    using `?type=${opts.type}` and POST body `{ type: opts.type, name: 'x' }`.
  - `it('changed nothing')`: for each fixture id, assert
    `opts.getRepos().accounts.rows.find(r => r.id === id)?.archivedAt` is null, then call
    `opts.assertUnchanged(id)`.
  - Keep the same test order as today (check the original files for ordering of the four items).
- `describeCaching(opts)` → `describe('caching', ...)` with the two tests
  `'sends X-Cache-Allow and the user-scoped Cache-Control on GETs'` and `'marks writes as never'`
  (PATCH via `send(app, 'patch', \`/bank/accounts/${id}.json\`, ALICE, opts.patchBody).expect(200)`).
- `describeRequestLogging(opts)` → `describe(opts.title, ...)` with its own `let app`,
  `beforeAll` (`buildBankTestApp({ WARD_LOG_LEVEL: 'debug' })`, `30_000`), `afterAll(app.close())`,
  and `it('never logs request or response bodies')` that spies on
  `['debug','info','log','warn','error']` with `mockImplementation(() => undefined)`, runs
  `await opts.exercise(app)` in `try`, asserts `expect(logged).not.toContain(marker)` for every
  `opts.secrets` entry, and restores spies in `finally`.

Imports: `./build-bank-test-app.js` (`ALICE`, `ALICE_ORG`, `BOB`, `BOB_ORG`, `buildBankTestApp`,
`NOT_FOUND_BODY`, `send`, `withoutTimestamp`), `./owner-matrix.js` (`NOT_FOUND_CASES`,
`type OwnerFixtures`), `./in-memory-bank-repos.js` (`type InMemoryBankRepos`), and
`INestApplication` from `@nestjs/common`. All relative imports end in `.js`. Add JSDoc to every
exported symbol; keep the file under 300 lines.

## Files to Change
- `backend/src/bank/tests/support/account-type-e2e.ts` — new shared harness.
