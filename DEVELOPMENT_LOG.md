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
