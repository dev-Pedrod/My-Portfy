# STATE

## Decisions

### AD-001

- **Decision**: The portfolio module stores its documents as JSONB in PostgreSQL, with identity and relations in relational columns of the same database. No second database is introduced for documents.
- **Reason**: The portfolio document (theme, navbar, sections and components tree) is read and written whole, while its identity, owner, origin template and view counts are relational. One database keeps template application in a single transaction and keeps the operated stack at the PostgreSQL the project already runs.
- **Trade-off**: The inside of a document is not relational data; reads that need a field inside it (search) extract it with JSONB path expressions instead of joins.
- **Scope**: portfolio module storage (`portfolio`, `portfolio_template`, `portfolio_preset`)
- **Date**: 2026-12-30
- **Status**: active

### AD-002

- **Decision**: A user portfolio and a catalog template are the same document shape. Applying a template copies its document into the user's portfolio; one renderer renders documents and nothing else.
- **Reason**: A real preview of a template is the rendered document itself, and a second model for templates would need a second renderer and a conversion on apply.
- **Trade-off**: Editing a catalog template later never propagates to portfolios already created from it; each portfolio is an independent copy from the moment it is applied.
- **Scope**: portfolio module, frontend portfolio renderer and editor
- **Date**: 2026-12-30
- **Status**: active

### AD-003

- **Decision**: The portfolio module is the only writer of portfolio data. Other modules (search, account purge, media cleanup) consume the portfolio through its public API and projections, never through its tables.
- **Reason**: Today `SearchRepository`, `UserRepository` and `ImageCleanupService` run SQL straight into `_template`; that is what turned one module's schema into every module's business and made the rebuild a cross-module excavation.
- **Trade-off**: Cross-module reads go through a named projection of the portfolio module instead of an ad-hoc join.
- **Scope**: whole backend
- **Date**: 2026-12-30
- **Status**: active

## Testing

> From `AGENTS.md`, `myportfy-frontend/package.json`, `myportfy-backend/pom.xml` and `.github/workflows/ci.yml` - written by the portfolio-rebuild spec, the first TLC feature in this repo.

| Code layer | Test type | Depth | Location | Command |
| --- | --- | --- | --- | --- |
| Backend rules, endpoints, persistence | unit + integration (JUnit 5, MockMvc, H2) | 1:1 to the spec's criteria, every edge case; each requirement ID in the `@DisplayName` of its test; response shapes pinned by contract files | `myportfy-backend/src/test/java/com/myportfy/<module>/**`, contracts in `myportfy-backend/src/test/resources/contracts/` | `cd myportfy-backend && JWT_SECRET=<segredo-longo> ./mvnw test -Dtest="<classes>"` |
| Backend whole suite | `./mvnw verify` (CI gate) | every existing test, contracts included | `myportfy-backend/` | `cd myportfy-backend && JWT_SECRET=<segredo-longo> ./mvnw verify` |
| Frontend components, hooks, document logic | unit (Vitest) | 1:1 to the spec's criteria for UI logic; each requirement ID in the test title | `myportfy-frontend/src/**/*.test.ts(x)` | `cd myportfy-frontend && npx vitest run <paths> --reporter=verbose` |
| Frontend whole suite + format | Vitest + Prettier gate | every existing test | `myportfy-frontend/` | `cd myportfy-frontend && npm test` |
| Frontend build | typecheck + production build | build gate | `myportfy-frontend/` | `cd myportfy-frontend && npm run build` |
| UI journeys | E2E (Playwright, `@smoke` in CI) | one journey per user-facing story, selectors by role and accessible text, disposable users | `myportfy-frontend/e2e/` | `cd myportfy-frontend && npm run e2e:smoke` |

## Handoff

- **Feature**: portfolio-rebuild / `.specs/features/portfolio-rebuild`
- **Phase / Slice**: Specify + Design + Tasks complete; João approved spec.md and tasks.md on 2026-12-30. Execute has not started: the slices wait for his word in the Portfólios do Zero chat
- **Completed**: none
- **In-progress**: none
- **Next step**: Execute starts at S1 when João gives the word in the Portfólios do Zero chat. Q1, Q2 and Q3 were answered by him on 2026-12-30, each with the recommended default (spec.md, Answers Q-E to Q-G); Q4 was answered earlier that day (Answers, Q-D)
- **Blockers**: none
- **Uncommitted files**: none
- **Branch**: `spec/portfolio-rebuild`
