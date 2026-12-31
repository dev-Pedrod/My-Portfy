# Portfolio Rebuild Tasks

**Approved**: yes - João approved the spec and these tasks on 2026-12-30. No slice starts until he gives the word in the Portfólios do Zero chat
**Slice gate**: `(cd myportfy-backend && JWT_SECRET=<segredo-longo> ./mvnw test -Dtest="com.myportfy.portfolio.**") && (cd myportfy-frontend && npx vitest run src/features/portfolio)`
**Run backend**: `cd myportfy-backend && JWT_SECRET=<segredo-longo> ./mvnw test -Dtest="com.myportfy.portfolio.**" -Dsurefire.useFile=false && grep -rhoE 'name="[A-Z]+-[0-9]+[^"]*"' target/surefire-reports/TEST-*.xml | sort -u`
**Run frontend**: `cd myportfy-frontend && npx vitest run src/features/portfolio --reporter=verbose`
**Run e2e**: `cd myportfy-frontend && npx playwright test e2e/portfolio-rebuild.spec.ts --reporter=list`
**Build**: `cd myportfy-backend && JWT_SECRET=<segredo-longo> ./mvnw verify; cd ../myportfy-frontend && npm test && npm run build && npm run e2e:smoke`

Slices land as separate issues in this order, one at a time, in the serial queue. Each slice is one commit with its tests; a slice is done when the tests named after its requirement IDs pass and the slice gate is green.

## Slices

- [ ] **S1** Schema and document core: the first migration creates `portfolio_template` and `portfolio` and seeds the catalog with the four templates decided in Q1 (Essencial, Criativo, Profissional, Personalizável) as full documents; `PortfolioDocument` parses, validates and serializes the document - DOC-01, DOC-02, DOC-03, DATA-01, DATA-02
  Where: the next Flyway migration under `myportfy-backend/src/main/resources/db/migration/`, `portfolio/domain/PortfolioDocument.java` and the registry beside it, the new entities and repositories under `portfolio/domain/` and `portfolio/infrastructure/`
- [ ] **S2** Template catalog API: list, detail with the document, and apply in one transaction - CAT-01, CAT-02, CAT-03, CAT-04
  Where: `portfolio/api/controller/PortfolioController.java`, `portfolio/application/TemplateCatalog.java` and `ApplyTemplate.java`, contract files for the three responses
- [ ] **S3** Own portfolio API: read-or-create under the per-owner lock, the draft save with the confirmed-email rule, publish and version restore, the image upload endpoint with its `kind` profiles - OWN-01, OWN-02, OWN-03, OWN-04, OWN-05, OWN-10, OWN-11, OWN-12
  Where: `portfolio/application/OwnPortfolioReader.java`, `SaveOwnPortfolio.java`, the upload path in `PortfolioUploads`' successor, contract files for the own responses
- [ ] **S4** Presets as documents: create, list, apply and delete, owner-scoped; the migration creates the new `portfolio_preset` - OWN-06, OWN-07, OWN-08, OWN-09
- [ ] **S5** The public page switches: the public read endpoint (with creation for an existing user who has none) rendering the published document only, the DocumentRenderer and its registry, and `/p/:username` rendering documents - PUB-01, PUB-02, PUB-06, RND-01
  Where: `portfolio/application/PublicPortfolioReader.java`, `myportfy-frontend/src/features/portfolio/renderer/` and `document/`, the `/p/:username` route in `routes/index.tsx`. The old editor's route redirects to the public page from this slice (design.md, Risks). The page ships without the view beacon in this slice; counting returns in S10 on the new tables, restarting at the wipe as authorized
  Gate also runs: `cd myportfy-frontend && npx playwright test e2e/portfolio-rebuild.spec.ts --reporter=list` (the public page journey)
- [ ] **S6** Renderer completion: the document's own palette under both app modes, the seal, posts resolved at read time, unknown components skipped, hidden sections honored - PUB-03, PUB-04, PUB-07, RND-02, RND-03
- [ ] **S7** The new editor core in the reference three-zone layout (top bar with save state, device switch and undo/redo; a single left panel with a tab header for the libraries, layers, appearance and page panels, and no icon rail; right panel with the clicked element's properties only, breadcrumb and device tabs): the canvas on the same renderer, the template library with live previews, click-to-edit panels, add, remove and reorder in the working document, the draft autosave with its save state, Publish and the version history - EDT-01, EDT-02, EDT-05, EDT-06
  Where: `myportfy-frontend/src/features/portfolio/editor/`, the rebuilt client in `features/portfolio/api/portfolio.ts`
- [ ] **S8** The navbar and section libraries and the navbar editing (the variant library per placement, and the navbar panel with logo, links and call to action; choosing a variant keeps the content), including "my blocks": a section of the user's own saved as a reusable block; the appearance panel (palettes, page colors, typography), and the phone layout overrides on the single content - EDT-03, EDT-04, EDT-07
- [ ] **S9** Free creation: exact-pixel free positioning with the phone flow fallback, and section and component animations (scroll-triggered entrance, the panel's animation controls, reduced-motion respect) - EDT-08, EDT-09
- [ ] **S10** Views and consumers switch: the migration recreates the views pair and drops the old preset table, the beacon counts on the new model, and search, account purge and media cleanup move to the portfolio module's API - PUB-05, CUT-01, CUT-03, CUT-04, CUT-05
  Where: the third migration, `portfolio/application/RegisterPortfolioView.java`, `PortfolioRetention.java`, `PortfolioImageReferences.java`, and the consumers in `search/`, `account/`, `privacy/` and `media/`
- [ ] **S11** Removal: the final migration drops the old portfolio tables, and the old module code, GenericTemplate, the hardcoded TemplatesSection list and the old editor are deleted (the home showcase surface remains, rendered from the catalog per Q4) - CUT-02
  Gate also runs: a structural search (ast-grep) proving zero `_template` references remain outside the migration history and `docs/specs/`

## Checks

**C1** - Every flow walked as a real user on the published dev environment, in all scenarios (happy path, each expected error, the edges), before the feature is called done: apply a template, edit and save, presets, the public page signed out, an unknown username (PUB-01, PUB-06, CAT-03, EDT-01, EDT-06)
Proof: browser dev-myportfy.netlify.app - the walk is logged under ## Handoff (Walked)

**C2** - The migrations of this feature leave users, posts and every non-portfolio table row-identical on a seeded database (CUT-01, CUT-02)
Proof: run backend | CUT-01 the views and presets migration leaves users and posts untouched

## Handoff

**Settled mid-build:** none
**Dispatched:** the plan reviewer (see review.md) - returned, all findings resolved in the plan files
**Walked:** none yet
