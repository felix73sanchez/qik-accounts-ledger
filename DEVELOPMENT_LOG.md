# Backend development log

Target: finish and verify Lessons 29–40, preserving existing financial guarantees and user changes.

## Starting point

- Lesson 29 previously committed as `33583d0` and documented by `8516a4b`; its isolated health E2E still writes to the tracked schema path.
- Lesson 30 had verified, uncommitted guard and decorator code.
- PostgreSQL and Redis containers are healthy. No separate assessment document was found among tracked files.

## Lesson 29 — GraphQL configuration

- Regression reproduced: initializing the isolated GraphQL module rewrote the versioned SDL.
- Tests now generate the code-first schema in memory; application startup outside test mode still writes `backend/schema.gql`.
- Main files: `graphql.module.ts`, `health.e2e-spec.ts`.
- Verified: 253 unit tests, 32 PostgreSQL integration tests, 15 GraphQL E2E tests, lint and build.
- Commit: `fix(graphql): isolate schema generation in tests`.

## Lesson 30 — GraphQL authentication

- Exported the opt-in `GraphqlAuthGuard` from `AuthModule`. It validates Bearer credentials through `TOKEN_SERVICE`, then gives `CurrentUser` a typed, request-scoped identity. Health remains public.
- Main files: `auth.module.ts`, `auth/presentation/graphql/`, `graphql-context.type.ts`, `graphql-auth.e2e-spec.ts`.
- Verified: 259 unit tests, 32 integration tests, 15 E2E tests, lint and build. Independent checks previously exercised the actual module, including JWT issuer/audience and missing identity.
- Commit: `feat(auth): implement GraphQL JWT guard and current user decorator`.

## Lesson 31 — Authentication resolver

- Added validated login input and a public payload containing only the token and its type.
- Reused `LoginUseCase`; invalid credentials return a generic unauthorized response. Full Nest initialization generated the SDL.
- Main files: `auth/presentation/graphql/`, `auth.module.ts`, `login.e2e-spec.ts`, `schema.gql`.
- Verified: 261 unit tests on the initial slice; the expanded working tree passed 263 unit, 32 integration, 19 E2E, lint and build. Independent Apollo probes found no blockers. All three migrations are applied in the test database.
- Commit: `feat(auth): expose authentication through GraphQL`.

## Lesson 32 — Account GraphQL contracts

- Added presentation-only Account and CreateAccountInput types, registered enums, and mapped bigint balances to exact decimal strings without exposing ownership.
- Main files: `accounts/presentation/graphql/` and `shared/presentation/graphql/currency.enum.ts`. Resolver wiring belongs to Lesson 33.
- Verified: 263 unit tests (including precision above Number.MAX_SAFE_INTEGER and strict input validation), 32 integration, 19 E2E, lint and build.
- Commit: `feat(accounts): implement GraphQL models inputs and mappers`.

## Lesson 33 — Account operations

- Added authenticated create, list, and detail resolvers. The owner is derived exclusively from the guard; foreign and missing accounts have the same response.
- Main files: `accounts.module.ts`, `accounts.resolver.ts`, `accounts.e2e-spec.ts`, `schema.gql`.
- Verified: 264 unit tests, 32 integration tests, 22 E2E with a full AppModule account suite against qik_ledger_test, independent ownership checks, lint, typecheck, build, and full schema generation.
- Commit: `feat(accounts): expose authenticated account operations through GraphQL`.

## Lesson 34 — Ledger contracts and persisted bounds

- Added GraphQL transaction, pagination and summary models; validated identifiers, enums, dates, pagination, text and exact positive decimal inputs.
- Persisted values cannot exceed signed PostgreSQL BIGINT. Historical totals remain arbitrary-precision Money; credit validates before changing balance, and transaction text is checked before writes.
- Main files: `ledger/presentation/graphql/`, `transaction.entity.ts`, `account.entity.ts`, `persisted-money-limit.ts`.
- Verified: 276 unit tests, 32 integration tests, 22 unchanged E2E cases passed before enabling the ledger resolver; subsequent combined E2E passed 26. Lint/build/typecheck and independent amount/Unicode checks passed.
- Commit: `feat(ledger): implement GraphQL transaction models and inputs`.

## Lesson 35 — Ledger operations

- Added authenticated registerTransaction, transactions and balanceSummary. Resolvers map DTOs and delegate ownership, idempotency and pessimistic locking to existing use cases.
- Main files: `ledger.resolver.ts`, `ledger.module.ts`, PostgreSQL account/ledger E2E, and generated schema.
- Verified: 277 unit tests, 32 integration tests and 26 E2E, including concurrent idempotency, rejected writes, filtered pagination and aggregates above BIGINT. Lint, build, typecheck, full schema generation and independent adapter checks passed.
- Commit: `feat(ledger): expose financial operations through GraphQL`.

## Lesson 36 — GraphQL error handling

- Centralized Apollo error codes and response sanitization without changing domain exceptions.
- Independent probes uncovered pre-existing validation messages reflecting inline literals. Masked those messages, preserving safe unknown-field diagnostics and a regression test.
- Main files: `graphql-error-format.ts`, `graphql.module.ts`, account/ledger and login E2E.
- Verified: 286 unit, 32 integration, 27 E2E, independent Apollo verification, lint/build/typecheck. Production Nest logging is a separate Lesson 40 review item.
- Commit: `feat(graphql): implement centralized domain exception handling`.

## Lesson 37 — Redis caching

- Cached only the default first history page. PostgreSQL owns authorization and a confirmed append-count version; version changes invalidate old cache keys without races or scans.
- Main files: `RedisStringCache`, `CachedTransactionRepository`, `ledger.module.ts`, `.env.example`.
- Independent checks found an idle-socket timeout mistaken for a command deadline. Replaced it with a bounded command deadline; real Redis read after idle, PONG and TTL passed.
- Verified: 290 unit, 32 integration, 27 E2E, lint/build/typecheck, and independent owner/version/fallback probes.
- Commit: `feat(cache): implement Redis caching with safe invalidation`.

## Lesson 38 — REST documentation

- Added development-only Swagger for existing REST greeting and a liveness endpoint; GraphQL stays documented through SDL and README examples.
- Extracted shared app configuration so validation and HTTP setup can be reused in E2E.
- Verified: 290 unit, 32 integration, 29 E2E, lint, build and typecheck. The production HTTP E2E verifies Swagger UI and raw documents are unavailable.
- Commit: `docs(api): configure Swagger and document GraphQL operations`.

## Lesson 39 — Full backend E2E

- Reused application bootstrap configuration in the PostgreSQL-backed Supertest suite. Added independent Argon2id fixtures, real login and Bearer checks, concurrent debit contention, sequential retries and invalid amounts.
- The suite hard-selects local qik_ledger_test, applies its existing migrations, cleans only generated fixture records in FK order, and closes the application.
- Verified: 290 unit, 32 integration, 33 E2E, lint, build, and test typecheck.
- Commit: `test(e2e): verify complete authenticated financial workflows`.

## Lesson 40 — Backend security and quality

- Hardened HTTP/GraphQL with explicit CORS, 64 KiB body limits, CSRF prevention, token/recursive-selection budgets, weighted complexity, depth checks, and a bounded per-IP login quota. Standard development introspection continues to work; production tools and detailed error logging remain off.
- Scoped Apollo to GraphQL Tools utils 12.0.2 for GHSA-c4qx-w738-7hr3. Production npm audit: zero; full audit: 23 development findings (2 high, 19 moderate, 2 low). No automatic major downgrades.
- Main files: `configure-application.ts`, `graphql-operation-policy.ts`, `graphql-error-format.ts`, `package-lock.json`, `docs/backend-review.md`.
- Final: 294 unit, 32 integration, 36 E2E; lint, build, test typecheck, independent policy probes and migration status passed. Unit coverage: 81.43% lines, 75.75% branches, 79.57% statements, 66.95% functions.
- Full compiled Nest startup passed in development and production. Live checks verified both health endpoints, dev-only GraphiQL/introspection/Swagger, real Argon2id login, exact high-value credit, Redis generation advance after committed append, and identical regenerated SDL. No new migration or frontend work.
- Commit: `refactor(backend): complete security quality and architecture review`.
