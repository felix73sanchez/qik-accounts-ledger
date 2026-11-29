# Backend security and quality review

## Architecture and integrity

The backend is a NestJS modular monolith in native ESM. Presentation adapters
validate GraphQL inputs and map public output; application use cases manage
authorization and orchestration; the domain owns Money and account/ledger
invariants; infrastructure implements repository and unit-of-work ports.
Auth depends on Users; Accounts consumes Auth for GraphQL guards; Ledger
consumes Accounts and Auth. Domain code does not import GraphQL or Redis.

PostgreSQL is authoritative. Writes lock the target account, check ownership,
funds and currency, and update the account and append the transaction in one
transaction. The unique (account, idempotency key) index is a second line of
defense. Retrying identical data returns the same movement; different data
with the same key is rejected. The application does not update or delete
ledger movements. Persisted amounts and balances are limited to signed BIGINT
without limiting PostgreSQL SUM results. Financial GraphQL fields use strings.

## Controls and tradeoffs

| Area | Control | Remaining limitation |
| --- | --- | --- |
| Identity | HS256 JWT with issuer, audience, expiration and subject checks; Argon2id password verification; Bearer guard derives the authenticated identity. | This assessment does not implement rotation, revocation, refresh tokens or MFA. Unknown users and incorrect passwords receive the same response but may take different times. |
| Ownership | All account/ledger operations derive the user from the verified request context and check ownership in PostgreSQL. Missing and foreign accounts are indistinguishable. | Apply equivalent authorization to any future resolver. |
| Injection and errors | TypeORM criteria and parameterized SQL; strict DTO validation; sanitized GraphQL messages and production error logs. | Forward generic error events to monitored logging in deployed environments. |
| Transport | GraphiQL, introspection and Swagger are development-only; CSRF prevention enabled; exact CORS allowlist for browser origins. | Native clients need no Origin header. Use TLS at the deployment edge; no wildcard or forwarded-header trust is configured. |
| Request cost | 64 KiB limits for JSON/forms, parser token budget, weighted AST budget, depth limit and per-process login quota. | For replicas and NAT-heavy traffic, add coordinated rate limiting and configure trusted proxies explicitly before deployment. |
| Performance | Ledger filtering uses account/date and account/type/date indexes; pagination is bounded and ordered. Balance summary uses one SQL aggregate. No relation expansion creates N+1 queries in this API. | Account listing is not paginated; introduce pagination before large portfolios. Versioned Redis history counts and SQL summaries still scale with history length; no load benchmark was run. |
| Cache | Redis accelerates one immutable history page with a database-derived generation. Current balances, summaries, idempotency and authorization never use Redis as truth. | Keep Redis private; disable with a zero TTL if no trusted instance is available. |
| Test data | Integration and full E2E use qik_ledger_test; E2E forces loopback and cleans only its own fixtures. | Never point tests at production hosts or share the test database across unrelated projects. |
| Dependencies | Runtime GraphQL Tools advisory fixed with a scoped 12.0.2 override for Apollo 5.5.2. | Remove the override when Apollo permits a patched version. The complete npm audit reports 23 development-tool findings (2 high, 19 moderate, 2 low), including glob/minimatch and the unused deployment tool chain. Production-only audit reports zero. Do not ship development dependencies in production. |

The full API and ledger fixture suite exercises token failures, ownership,
precision, concurrent retries and withdrawals, and reconciliation between the
persisted account balance and the signed sum of its movements.

## Operational checklist

1. Use a real JWT secret and separate credentials in every environment.
2. Apply reviewed migrations explicitly; never enable TypeORM synchronization.
3. Run unit, integration, E2E, typecheck, lint and build before release.
4. Run `npm audit --omit=dev` alongside the complete development audit.
5. Treat `GET /health` and GraphQL `health` as process liveness, not dependency readiness.
