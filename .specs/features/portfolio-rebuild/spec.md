# Portfolio Rebuild Specification

**Approved**: yes - João approved this spec on 2026-12-30; Q1, Q2 and Q3 answered the same day (Answers, Q-E to Q-G), Q4 answered earlier that day (Answers, Q-D)

## Problem Statement

The portfolio was never modeled as a portfolio. It grew out of the first version's navbar table: `_template` is the portfolio under a name that means a reusable model, its content is spread over dozens of flat columns added across 68 migrations, the one layout is a hardcoded React component, and the templates offered to users are a fixed list of color and font packs written in frontend code. There is no template catalog in the database and no document a renderer could render, so the editor João approved (libraries of templates, navbars and sections, free creation) has nothing to stand on. The portfolio area is rebuilt from scratch: new tables, new layouts, a real catalog, one document model, one renderer, one editor.

## Goals

- [ ] After the cutover, the schema holds no `_template`, `_portfolio_section`, `_portfolio_section_items` or old `_portfolio_preset`, and every portfolio read in the product comes from a document stored in `portfolio`
- [ ] The template catalog is data: adding a template is a seed migration, and the hardcoded showcase list in the frontend is deleted
- [ ] One renderer renders every user portfolio and every catalog template preview; `GenericTemplate` no longer exists, and the home showcase renders from the catalog instead of the hardcoded `TemplatesSection` list
- [ ] Users, posts, feed and social data are row-identical before and after every migration of this feature

## Out of Scope

| Feature | Reason |
| --- | --- |
| Migrating today's portfolio data into the new model | João accepted wiping it: "mesmo que precise excluir os dados de portifolios de hoje" |
| MongoDB or any second database for the documents | AD-001: documents live in PostgreSQL JSONB, in the same transaction as their relational identity |
| Splitting the portfolio into a microservice | The portfolio stays a module of the monolith, reached through its public API (AD-003) |
| Any change to users, posts, feed or social data | The rebuild touches portfolio tables only; every other module consumes the portfolio through its API |
| A new image pipeline | Uploads keep going through the existing media providers; the document stores the returned reference |
| User-submitted or user-sold templates | The catalog is seeded by migration in this version; opening it to users is a later feature |
| Portfolio analytics beyond the view counts kept today | The views design of #879 carries over unchanged; no new reporting surface |

---

## Must never

| # | Must never | Criterion |
| --- | --- | --- |
| N1 | One user writes or deletes another user's portfolio or presets | OWN-05 |
| N2 | A sequential database id appears in a portfolio API response | OWN-04 |
| N3 | A migration of this feature deletes or alters data outside the portfolio tables | CUT-01 |
| N4 | An invalid or oversized document is persisted | DOC-03 |
| N5 | The public portfolio page exposes how many views the portfolio has | PUB-05 |
| N6 | Applying a template or a preset changes anything outside the user's own portfolio document | CAT-03 |
| N7 | A portfolio renders in the app theme's colors instead of its own | PUB-03 |

## External behavior

| Behavior relied on | Verified by | Evidence |
| --- | --- | --- |
| The image storage provider (Cloudinary first, S3 fallback) stores an uploaded image and returns its URL; the portfolio document keeps only the returned reference | test | The media providers are exercised by the backend test suite that runs in `./mvnw verify`; the current portfolio photo, logo and card uploads already run on this provider in the dev environment (code read on 2026-12-30: `ImageStorageProvider` under `myportfy-backend/src/main/java/com/myportfy/media/`) |
| The public page reports a view through a beacon only after the page effectively renders, and repeats of the same visitor's report are ignored | doc | `docs/specs/portfolio-views.md`, the views design in force since #879, kept unchanged by this rebuild |

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Q1: the initial catalog set | Seed the four identities the home showcase already names (Essencial, Criativo, Profissional, Personalizável), rebuilt as full documents | They are the only template identities the product has ever shown; the catalog table turns growing the set into a seed change, not code. João's decision on 2026-12-30 (Answers, Q-E): yes to the recommended default | y |
| Q2: the portfolio category filter of the search work in flight | This rebuild absorbs it (CUT-05); the search issue keeps only its post and user filters | On the old model the category does not exist; building it there is throwaway work removed weeks later by the cutover. João's decision on 2026-12-30 (Answers, Q-F): yes to the recommended default | y |
| Q3: document payload caps | 256 KB serialized and 300 components per document (DOC-03) | A guardrail for the 512 MB API and for public page weight, far above anything the current flat model can hold. João's decision on 2026-12-30 (Answers, Q-G): yes to the recommended default | y |
| Q4: the home page template showcase for signed-out visitors | It stays on the home page as it is, fed by the real catalog; later it moves to a dedicated template library page with a rendered preview of each template | João's decision on 2026-12-30 (Answers, Q-D): the showcase keeps its place on the home in this version; the library page is a later step, recorded here and not a criterion of this feature | y |
| Portfolio visibility | No visibility flag of its own; a portfolio is reachable while its owner's account is active and answers not found while the account is disabled | Exactly today's behavior in the public reader; no criterion needs a new flag | y - settled by the codebase |
| Portfolios per user | Exactly one; `owner_id` is unique in `portfolio` | Today's model and every surface assume one; nothing in the rebuild asks for more | y - settled by the codebase |
| Migration numbering | Versions are assigned in slice order, continuing from the last applied version (V68 when this spec was written) | Flyway applies in version order; this spec fixes each migration's content and order, the numbers follow at build time | y - settled by the codebase |

**Open questions:** none. Q5 (draft and publish, with autosave and restorable versions), raised after the approval by the reference model João named on 2026-12-30 (Answers, Q-H), was answered by João the same day (Answers, Q-I): the reference flow is adopted, and the data model and the save criteria were amended accordingly (a draft document beside the published one, and a versions store). Q1 (initial catalog set), Q2 (the search category filter) and Q3 (document payload caps) were answered by João on 2026-12-30, each with the recommended default, and are recorded in Answers as Q-E, Q-F and Q-G. Q4 (the home showcase) was answered by João earlier on 2026-12-30 and is recorded in Answers as Q-D. None blocks the schema slice; Q1 fixed the seed's content.

## Answers

- Q-A Rebuild the portfolio area from scratch and delete today's portfolio data: "eu quero refazer do zero a parte de portifolios, mesmo que precise excluir os dados de portifolios de hoje" - criteria DOC-01, DATA-01, CUT-01, CUT-02; Out of Scope (data migration)
- Q-B The rebuild covers the tables, the layouts, everything: "recriar as tabelas, os layouts, tudo, entende?" - criteria DOC-01, RND-01, EDT-01, CUT-02
- Q-C Use JSONB in the parts that are documents: "talvez ja refazer usando jsonb em algumas partes" - criteria DOC-01, DATA-01; AD-001 in `.specs/STATE.md`
- Q-D The home showcase stays as it is, and later moves to a template library page with a preview of each template: "quero que ela continue como está. posteriormente vamos enviar para uma pagina de bibliotecas de templates, com pré visualização de cada template" - Q4 in Assumptions (confirmed); the library page is a later step outside this feature's criteria
- Q-E The initial catalog is seeded with the four current templates (Essencial, Criativo, Profissional, Personalizável) as full documents: "sim para tudo" (João, 2026-12-30, answering Q1 to Q3 together, each with its recommended default) - Q1 in Assumptions (confirmed); criteria DATA-02, CAT-01
- Q-F This rebuild absorbs the portfolio category filter of the search work (#1144), matched on the category of the portfolio's origin template in the catalog: "sim para tudo" - Q2 in Assumptions (confirmed); criterion CUT-05
- Q-G The document caps are 256 KB serialized and 300 components per document: "sim para tudo" - Q3 in Assumptions (confirmed); criterion DOC-03
- Q-H The editor and template experience follow the FlamePages model, with the My-Portfy identity: "estude este site: https://flamepages.com/pt/builder https://flamepages.com/pt/templates, eh exatamente isso que eu quero para a parte do portifolio. exatamente dessa forma, mas com a nossa cara" (João, 2026-12-30) - the three-zone editor, the appearance panel and the template library are recorded in design.md (Editor) and tasks.md (S7, S8); the reference's landing-page business features (lead forms, A/B tests, ad dynamic text, custom code, AI credits) stay out, and the portfolio components remain the product's own. The one point that goes beyond the approved criteria, draft and publish with autosave and restorable versions, is asked as Q5
- Q-I Draft and Publish are adopted, with autosave and restorable versions: "Adotar rascunho e Publicar, com salvamento automático e versões" (João, 2026-12-30, answering Q5) - Q5 in Assumptions; criteria OWN-02, OWN-11, OWN-12 and PUB-01 as amended, with the draft document and the versions store in design.md

## User Stories

### P1: The portfolio is a document ⭐ MVP

**User Story**: As a portfolio owner, I want my whole portfolio kept as one document so that an editor can reshape it freely instead of filling fixed fields.

**Why P1**: Every other story reads or writes this document; there is no rebuild without it.

**Acceptance Criteria**:

1. **DOC-01** The system SHALL store each portfolio and each catalog template as one document in a JSONB column, the document carrying a version, a theme, a navbar configuration and the ordered tree of sections and components, identical in shape for a portfolio and for a template
2. **DOC-02** WHEN a document is saved THEN the system SHALL validate it against the current document version (known component types only, the required properties of each type within their bounds, sections in a single ordered list, rich text sanitized in the current rich-text format, every URL property restricted to http, https or an in-page anchor) and SHALL reject an invalid document with status 422 and the stable error code PORTFOLIO_DOCUMENT_INVALID, persisting nothing
3. **DOC-03** IF a submitted document exceeds 256 KB serialized or 300 components THEN the system SHALL reject the save with status 422 and the stable error code PORTFOLIO_DOCUMENT_TOO_LARGE, persisting nothing
4. **DATA-01** The system SHALL keep identity and relations in relational columns: `portfolio` (id, public_id unique, owner_id unique referencing `_user`, template_id referencing `portfolio_template`, document, created_at, updated_at, disabled_at) and `portfolio_template` (id, public_id unique, name, category, description, document, sort_order, system_default)
5. **DATA-02** WHEN the schema migration runs THEN the system SHALL seed `portfolio_template` with the initial catalog set decided in Q1 (Essencial, Criativo, Profissional, Personalizável), each as a full document, exactly one of them marked system_default

**Independent Test**: Save a document through the persistence layer and read it back equal as a parsed document (JSONB normalizes the stored bytes, so equality is of the document, not of the text); submit one document with an unknown component type and one over the cap and watch both rejected with nothing stored.

---

### P1: A real template catalog

**User Story**: As a new user, I want to start from a real template so that my portfolio looks designed before I write a word.

**Why P1**: Templates as data are the core of the rebuild; the hardcoded showcase is one of the things being replaced.

**Acceptance Criteria**:

1. **CAT-01** WHEN a signed-in user lists the template catalog THEN the system SHALL return every template's publicId, name, category and description ordered by sort_order, and SHALL NOT include any document body in the list response
2. **CAT-02** WHEN a signed-in user opens one catalog template THEN the system SHALL return that template's full document, so the client renders the real preview from the document itself
3. **CAT-03** WHEN a signed-in user with a confirmed email applies a catalog template THEN the system SHALL, in one transaction, replace the user's draft document with a copy of the template's document and set the portfolio's template reference to that template, changing nothing outside the user's portfolio row; the published document changes only on publish (OWN-11)
4. **CAT-04** IF a user applies a template publicId that does not exist THEN the system SHALL answer 404 and change nothing

**Independent Test**: List the catalog, open one template, apply it, and read back a portfolio whose document equals the template's document while the account's posts and profile are untouched.

---

### P1: My portfolio, saved as a document

**User Story**: As a portfolio owner, I want to read and save my portfolio document so that the editor works on the same thing the public page shows.

**Why P1**: This is the write path every editor slice depends on, under the standing rules: writes need a confirmed email, and no sequential id leaves the API.

**Acceptance Criteria**:

1. **OWN-01** WHEN a signed-in user reads their own portfolio and none exists THEN the system SHALL create it by copying the system_default template's document as both the draft and the published document, and SHALL return the created portfolio
2. **OWN-02** WHEN a signed-in user with a confirmed email edits their portfolio THEN the system SHALL persist the submitted document as the portfolio's draft (the editor's autosave), leaving the published document untouched, and return the saved draft
3. **OWN-03** IF a signed-in user whose email is not confirmed tries to save or apply THEN the system SHALL answer 403 with the stable error code EMAIL_NOT_CONFIRMED and persist nothing
4. **OWN-04** The system SHALL expose no sequential database id in any portfolio response; every portfolio response is addressed by publicId and its shape is pinned by a contract file under `myportfy-backend/src/test/resources/contracts/`
5. **OWN-05** The system SHALL bind every own-portfolio and preset operation to the signed-in user's own rows; no request parameter selects another user's portfolio or preset
6. **OWN-10** WHEN a signed-in user uploads an image for their portfolio THEN the system SHALL validate it under the profile of its kind (raster only, EXIF stripped and width capped, for photos and component images; raster or a server-sanitized SVG for a logo) and SHALL return the stored media reference
7. **OWN-11** WHEN the owner publishes THEN the system SHALL, in one transaction, replace the published document with the current draft and record the new published document as a restorable version; the public page SHALL render only the published document, never the draft
8. **OWN-12** WHEN the owner restores a recorded version THEN the system SHALL replace the draft with that version's document, leaving the published document untouched until the next publish

**Independent Test**: With a fresh account, read the own portfolio and receive the default template's document; save an edited document and read it back; repeat the save with an unconfirmed-email account and watch the 403.

---

### P1: My presets are documents too

**User Story**: As a portfolio owner, I want to save my current design as a preset and reapply it later, the way I can today.

**Why P1**: Presets exist today as serialized payloads in `_portfolio_preset`; the feature carries over onto the document model instead of dying in the rebuild.

**Acceptance Criteria**:

1. **OWN-06** WHEN a signed-in user creates a preset from a document and a name THEN the system SHALL store it under their own account with its own publicId; WHEN they list their presets THEN the system SHALL return only their own presets, names and publicIds, without document bodies
2. **OWN-07** WHEN a signed-in user applies one of their own presets THEN the system SHALL replace their draft document with the preset's document
3. **OWN-08** IF a preset publicId does not exist or belongs to another user THEN the system SHALL answer 404 on apply and on delete, changing nothing
4. **OWN-09** WHEN a signed-in user deletes one of their own presets THEN the system SHALL remove the preset and leave their portfolio document untouched

**Independent Test**: Create a preset from an edited document, change the portfolio, apply the preset and watch the earlier design return; try to apply another user's preset id and watch the 404.

---

### P1: The public page renders any document

**User Story**: As a visitor, I want to open a public portfolio and see it exactly as its owner designed it.

**Why P1**: `/p/:username` is the product's public face and the only portfolio surface that never required sign-in; it must survive the rebuild rendering the new model.

**Acceptance Criteria**:

1. **PUB-01** WHEN anyone, signed in or not, opens `/p/:username` THEN the system SHALL render that user's published portfolio document, with no sign-in required
2. **PUB-02** IF the username does not exist or its account is disabled THEN the public read SHALL answer 404 and the page SHALL show the portfolio not-found state
3. **PUB-03** WHILE a portfolio renders, in the app's light mode and in its dark mode, the system SHALL paint it only with the document's own palette and fonts; the app theme SHALL NOT change any color inside the portfolio
4. **PUB-04** The public portfolio page SHALL end with the "Feito com MyPortfy" seal, and the seal SHALL link to the home page
5. **RND-01** The renderer SHALL render any document of the current version by resolving each component through the component type registry, producing the desktop and the phone rendering from the same document content
6. **RND-02** IF a document holds a component whose type the registry does not know THEN the renderer SHALL skip that component and render the rest of the document, never failing the page
7. **PUB-06** WHEN the public page of an existing, active user who has no portfolio yet is opened THEN the system SHALL create that user's portfolio from the system_default template and render it, as the public read does today
8. **PUB-07** WHEN a rendered document holds a posts component THEN the system SHALL resolve the posts it references at read time, by publicId, and render them with the document; a referenced post that no longer exists SHALL be omitted, never rendered as a placeholder

**Independent Test**: Apply two different templates to two accounts and open both public pages signed out: each renders its own document, its own colors in both app modes, with the seal at the end; an unknown username shows the not-found state.

---

### P1: The visit is counted once, and never shown

**User Story**: As a portfolio owner, I want visits to my public page counted the way they are today, so that the rebuild does not change what a visit means.

**Why P1**: The counting design of #879 (effective view, unique visitor, no public counter) is a standing product rule; the rebuild recreates its tables on the new model without changing the rules.

**Acceptance Criteria**:

1. **PUB-05** WHEN the public page reports an effective view through the beacon THEN the system SHALL record at most one view per visitor per portfolio (the signed-in user's id, or the SHA-256 hash of the visitor cookie for an anonymous visitor, never the raw cookie, never both), SHALL consolidate detail older than about 60 days into the monthly aggregate, and the public portfolio response SHALL NOT contain any view count

**Independent Test**: Open a public portfolio twice as the same anonymous visitor and once signed in as another user: the detail holds exactly two rows, and no response of the public API carries a count.

---

### P1: The new editor

**User Story**: As a portfolio owner, I want to edit my portfolio by clicking the part I want to change, so that editing feels like touching the page, not filling a form about it.

**Why P1**: The editor is the reason for the rebuild; its shape was approved by João in the prototype work (libraries, click-to-edit, no all-in-one sidebar).

**Acceptance Criteria**:

1. **EDT-01** WHEN a signed-in user opens the editor THEN the system SHALL show their own portfolio rendered by the same renderer as the public page, in edit mode
2. **EDT-02** WHEN a user opens the template library in the editor THEN the system SHALL list the catalog templates with a live rendered preview of each template's document, and choosing one SHALL apply it under CAT-03
3. **EDT-05** WHEN a user clicks a component in the editor THEN the system SHALL open that component's editing controls only; the editor SHALL NOT show every component's controls at once
4. **EDT-06** WHEN a user adds, removes or reorders a section or a component THEN the system SHALL reflect the change in the working document and in the rendered preview before anything is saved
5. **RND-03** WHILE a section is marked not visible in the document the renderer SHALL NOT render it on the public page, and the editor SHALL still show it, marked as hidden

**Independent Test**: Open the editor, click one component and watch only its controls open; add a section and see it in the preview before saving; hide a section, save, and find it gone from the public page but present in the editor.

---

### P1: Libraries, and one content for every screen

**User Story**: As a portfolio owner, I want libraries of navbars and sections to build from, and the same content on computer and phone.

**Why P1**: The libraries are the approved editor direction, and the single-content rule (only the phone layout is phone-specific) was settled in the prototype work.

**Acceptance Criteria**:

1. **EDT-03** WHEN a user opens the navbar library THEN the system SHALL offer navbar variants across placements (top, bottom, left side, right side, expanding side), and choosing one SHALL change only the document's navbar configuration
2. **EDT-04** WHEN a user opens the section library THEN the system SHALL group the section types by topic, presentation first, and adding a type SHALL append a section of that type with its default components to the document
3. **EDT-07** The editor SHALL keep a single content for computer and phone: an edit to a component's content SHALL appear at both widths, and only layout overrides the document marks for phone MAY render differently at phone widths

**Independent Test**: Swap the navbar to an expanding side variant and watch only the navbar change; add a presentation section from the library; edit a heading on desktop width and find the same text at phone width.

---

### P2: Free creation

**User Story**: As a portfolio owner, I want to drag components to the exact pixel and animate them, so that the page can look like anything I imagine.

**Why P2**: Free positioning and animations complete the approved direction ("extremamente livre para criar"); they widen the editor after the library-based core is live, inside the same feature.

**Acceptance Criteria**:

1. **EDT-08** WHERE a component carries a free position in the document, WHEN a user drags it in the editor THEN the system SHALL store the exact pixel position in the document, the renderer SHALL honor it at desktop widths, and at phone widths the renderer SHALL fall back to the flow layout
2. **EDT-09** WHERE a section or a component carries an animation in the document the renderer SHALL play the named animation when it enters the viewport (a section's animation is the transition felt between sections as the page scrolls), and SHALL render it statically when the visitor prefers reduced motion

**Independent Test**: Drag a component to a free position, save, reload the public page at desktop width and find it at the stored position; narrow to phone width and find it back in the flow.

---

### P1: Cutover without collateral

**User Story**: As the developer, I want the old portfolio module gone and every other module reading the new one, so that the rebuild ends instead of leaving two portfolios forever.

**Why P1**: João's standing rule: what was replaced is removed in the same movement, with its consumers mapped first. The consumers are search, account purge and media cleanup, which today read the old tables directly.

**Acceptance Criteria**:

1. **CUT-01** WHEN the views-and-presets migration runs THEN the system SHALL drop the old `portfolio_view`, `portfolio_view_monthly` and `_portfolio_preset` tables and create the new-model `portfolio_view` and `portfolio_view_monthly` keyed to `portfolio`, touching no other table
2. **CUT-02** WHEN the removal slice lands THEN the final migration SHALL drop `_template`, `_portfolio_section` and `_portfolio_section_items`, the repository SHALL contain no code that reads or writes the old portfolio tables (the Template entity and controller, the old application services, GenericTemplate, the hardcoded TemplatesSection list and the old editor are deleted; the home showcase surface remains, rendered from the catalog per Q4), and the old `/templates` routes SHALL answer 404
3. **CUT-03** WHEN an account is anonymized or purged THEN the system SHALL delete that user's portfolio, presets and view rows through the portfolio module, as the purge does today
4. **CUT-04** WHEN the media cleanup checks whether a stored image is still referenced THEN the system SHALL count the images referenced inside any stored document (user portfolios, catalog templates and user presets) as in use, so a cleanup never deletes an image a document shows
5. **CUT-05** WHEN a signed-in user searches portfolios THEN the system SHALL read the new `portfolio` table through the portfolio module's projection, and a filter by template category SHALL match the category of the portfolio's origin template

**Independent Test**: Run the migrations against a database that holds users, posts and a portfolio: afterwards the non-portfolio tables are row-identical, the old portfolio tables are gone, search finds the portfolio in the new table, and purging the owner removes exactly their portfolio data.

---

## Sources

- FlamePages builder and templates (https://flamepages.com/pt/builder, https://flamepages.com/pt/templates) - the reference model João named on 2026-12-30 for the editor and the template experience: the three-zone builder, native blocks, the appearance panel, per-device layout adjustment and full-page templates, adopted with the My-Portfy identity and without its landing-page business features
- `docs/specs/portfolio.md` - the historical spec of the current portfolio: the behaviors that carry over (one portfolio per user, the public page, presets, uploads through the media pipeline)
- `docs/specs/portfolio-views.md` - the views counting design in force since #879, kept by PUB-05
- `AGENTS.md` - the project rules this spec conforms to: response-shape contracts (minimization), query budgets (portfolio reads at most 2), one E2E journey per UI change, the expand-migrate-contract rule for shared contracts
- Migrations V1 to V68 in `myportfy-backend/src/main/resources/db/migration/` - the current schema this rebuild replaces, including V55, which already dropped `_template_sections` and the legacy navbar columns
