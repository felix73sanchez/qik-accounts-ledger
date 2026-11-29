# Backend completion: Lessons 29–40
Branch: feat/backend-completion. Delivery: independent local Conventional Commits; no push.
Runner: Jest, Supertest, PostgreSQL test database, Oxlint and Nest build.

## Specs
- S29: “Evita que las pruebas sobrescriban el schema.gql versionado con esquemas parciales.”
- S30: “Reutiliza TOKEN_SERVICE y los contratos existentes.”
- S31: “Mutation login.”
- S32: “No permitas que el cliente establezca el saldo inicial, estado interno o propietario de una cuenta.”
- S33: “Mutation createAccount.” “Query accounts.” “Query account.”
- S34: “Los importes recibidos deben convertirse directamente desde strings a bigint.”
- S35: “Todas las operaciones financieras deben estar protegidas mediante JWT y validación de propiedad.”
- S36: “Define códigos de error estables dentro de extensions.code”
- S37: “No caches saldos o resúmenes financieros si no puedes justificar y garantizar la consistencia requerida.”
- S38: “Configura Swagger para los endpoints REST existentes y aquellos que estén justificados por la prueba técnica.”
- S39: “Las pruebas deben ejecutar la aplicación real con PostgreSQL de pruebas.”
- S40: “Realiza una auditoría completa del backend.”

## Tasks
- T29 — S29 — inline — verified; fix(graphql): isolate schema generation in tests
- T30 — S30 — inline with independent verifier — verified; feat(auth): implement GraphQL JWT guard and current user decorator
- T31 — S31 — inline with independent verifier — verified; feat(auth): expose authentication through GraphQL
- T32 — S32 — inline — verified; feat(accounts): implement GraphQL models inputs and mappers
- T33 — S33 — inline with independent verifier — verified; feat(accounts): expose authenticated account operations through GraphQL
- T34 — S34 — inline with independent verifier — verified; feat(ledger): implement GraphQL transaction models and inputs
- T35 — S35 — inline with independent verifier — verified; feat(ledger): expose financial operations through GraphQL
- T36 — S36 — inline with independent verifier — verified; feat(graphql): implement centralized domain exception handling
- T37 — S37 — inline with independent concurrency verifier — verified; feat(cache): implement Redis caching with safe invalidation
- T38 — S38 — inline — verified; docs(api): configure Swagger and document GraphQL operations
- T39 — S39 — inline — verified; test(e2e): verify complete authenticated financial workflows
- T40 — S40 — inline with independent security verifier — verified; refactor(backend): complete security quality and architecture review

## Log
- L1 — User request: “Comienza ahora con la inspección del repositorio y continúa hasta completar la Lección 40.”
- Inspection: PostgreSQL and Redis containers healthy; Lesson 29 committed, Lesson 30 implemented but uncommitted; no assessment document found among tracked docs. Unrelated .gitignore and .atl/ changes must remain outside commits.
