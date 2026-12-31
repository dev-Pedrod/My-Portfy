# Portfolio Rebuild Design

**Spec**: `.specs/features/portfolio-rebuild/spec.md`
**Status**: Draft
**Reviewed**: review.md

---

## Architecture Overview

**Approach: parallel build, per-surface switch.** The new portfolio module grows beside the old one. Each surface (catalog, own portfolio, public page, editor) switches its frontend and backend in the same slice, so the published site never runs a frontend against a missing backend on the same surface. Cross-module consumers (search, account purge, media cleanup) switch next, and only then do the old tables and code go away. Two alternatives were rejected: a big-bang replacement (unreviewable, against the serial one-issue queue) and remodeling `_template` in place (keeps the wrong names and the accumulated flat model this rebuild exists to replace).

The module keeps the monolith's shape: a `portfolio` package with `api`, `application`, `domain` and `infrastructure`, reached by other modules only through its public API (AD-003). A portfolio is one row: relational identity plus one JSONB document. A catalog template is the same document in another row (AD-002). One renderer renders documents; the public page, the editor canvas and the template previews are that renderer in three modes.

```mermaid
sequenceDiagram
    participant U as Signed-in user
    participant E as Editor (frontend)
    participant C as PortfolioController
    participant A as ApplyTemplate
    participant DB as PostgreSQL
    U->>E: opens the template library (EDT-02)
    E->>C: GET /portfolios/templates
    C-->>E: names, categories, descriptions (CAT-01)
    E->>C: GET /portfolios/templates/{publicId}
    C-->>E: the template document (CAT-02)
    E->>E: DocumentRenderer previews the document
    U->>E: applies the template
    E->>C: POST /portfolios/me/apply-template/{publicId}
    C->>A: apply(owner, templatePublicId)
    A->>DB: read template document; write portfolio document + template_id, one transaction (CAT-03)
    A-->>E: the saved portfolio
```

```mermaid
graph TD
    RP[Public page /p/:username] --> DR[DocumentRenderer]
    ED[Editor] --> DR
    TP[Template preview] --> DR
    DR --> REG[Component type registry]
    ED --> API[features/portfolio/api]
    API --> PC[PortfolioController]
    PC --> OWN[Own portfolio use cases]
    PC --> CAT[TemplateCatalog]
    PC --> PUB[PublicPortfolioReader]
    OWN --> DOC[PortfolioDocument + validator]
    CAT --> DOC
    PUB --> DOC
    DOC --> DB[(portfolio / portfolio_template / portfolio_preset)]
    SRCH[search module] --> PROJ[portfolio public API: search projection]
    PURGE[privacy module] --> RET[portfolio public API: retention]
    MEDIA[media cleanup] --> IMG[portfolio public API: image references]
```

---

## Code Reuse Analysis

### Existing Components to Leverage

| Component | Location | How to Use |
| --- | --- | --- |
| Image storage providers | `myportfy-backend/src/main/java/com/myportfy/media/` (`ImageStorageProvider`) | The one upload endpoint delegates to it; the document stores the returned URL |
| Allowed font registry | `portfolio/domain/AllowedPortfolioFont.java` | The document validator checks theme fonts against the same registry |
| Response-shape contract harness | `myportfy-backend/src/test/resources/contracts/` + `**/api/contract/` tests (#927) | New contract files pin every new response; the old portfolio contracts are deleted in the removal slice |
| Views counting design | `docs/specs/portfolio-views.md`, `RegisterPortfolioView`, V59 | Recreated on the new model with the same rules (PUB-05) |
| Current user access | `authentication/application/CurrentUserProvider` | Every own-portfolio operation takes the owner from it, never from a parameter (OWN-05) |
| Frontend primitives and theme | `myportfy-frontend/src/shared/ui/` | Editor panels and libraries build on them; the portfolio subtree keeps its own palette (PUB-03) |
| E2E harness | `myportfy-frontend/e2e/`, `docs/e2e.md` | One journey per user-facing story, disposable users, selectors by role and text |

### Integration Points

| System | Integration Method |
| --- | --- |
| Search | Reads portfolios through the portfolio module's search projection (CUT-05), replacing the direct `_template` queries in `search/infrastructure/SearchRepository.java` |
| Account purge and anonymization | Calls the portfolio module's retention entry point (CUT-03), replacing the native deletes in `account/infrastructure/UserRepository.java` |
| Media cleanup | Asks the portfolio module for the image references inside documents (CUT-04), replacing the SQL into `_template` in `media/application/ImageCleanupService.java`. The scan covers every stored document (the published and draft documents and the versions in `portfolio` and `portfolio_version`, plus `portfolio_template` and `portfolio_preset`), as today's check covers the preset payload too, and extracts the navbar logo `imageUrl`, `image` component urls and `project-card` `imageUrl` values |
| Architecture boundary test | New cross-module uses go through `portfolio.api` only, so the module boundary the test guards stays honest |

---

## Components

### PortfolioDocument (backend domain)

- **Purpose**: The typed model of the document and the rules a document must satisfy.
- **Location**: `myportfy-backend/src/main/java/com/myportfy/portfolio/domain/PortfolioDocument.java`, with the component type registry beside it
- **Interfaces**:
  - `PortfolioDocument.parse(String json)` - parses or throws the invalid-document exception
  - `List<String> validate(PortfolioDocument doc)` - the violations of DOC-02 and DOC-03, empty when valid
  - `String toJson()` - the canonical serialized form that is stored and returned
- **Validation rules** (DOC-02, in full): known section and component types only; each type's required properties present and inside the bounds of the registry tables below; theme fonts in `AllowedPortfolioFont`; rich-text properties (the `text` component's text, `project-card` and `experience-item` descriptions, the presentation section's bio) sanitized on save by the existing `RichTextSanitizer`, in the current rich-text format, because the renderer injects stored rich text as HTML; every URL property (`button.href`, `social-links` item urls, `project-card.linkUrl`, the navbar cta `href`, `image.url`, the logo `imageUrl`, the presentation photo) restricted to http, https or an in-page anchor (`#...`), as today's photoUrl rule
- **Dependencies**: Jackson (the stack's JSON library), `AllowedPortfolioFont`, `RichTextSanitizer`
- **Reuses**: The section type names of today's `SectionType`, renamed to say what they are (HERO becomes presentation)

### Portfolio entities and repositories (backend)

- **Purpose**: Relational identity plus the JSONB document, one row per portfolio, template and preset; the views pair recreated from V59.
- **Location**: `portfolio/domain/Portfolio.java`, `PortfolioTemplate.java`, `PortfolioPreset.java`, `PortfolioView.java`, `PortfolioViewMonthly.java`; `portfolio/infrastructure/` repositories
- **Interfaces**:
  - `PortfolioRepository.findByOwnerId(long ownerId)` - the own read, one query
  - `PortfolioQueryRepository.findPublicByUsername(String username)` - owner state and document in one projection (public read budget: 1 query)
  - `PortfolioTemplateRepository.findAllByOrderBySortOrder()` / `findByPublicId(UUID)`
  - `PortfolioPresetRepository.findAllByOwnerId(long ownerId)` - owner-scoped by construction
- **Dependencies**: JPA/Hibernate; the document column maps with `@JdbcTypeCode(SqlTypes.JSON)`, native in Hibernate 6, no new dependency
- **Reuses**: The repository and projection patterns of the current module (`PortfolioQueryRepository`, `PortfolioRowMapping`)

### Portfolio use cases (backend application)

- **Purpose**: One class per capability, thin controller above them.
- **Location**: `portfolio/application/`: `TemplateCatalog`, `ApplyTemplate`, `OwnPortfolioReader`, `SaveOwnPortfolio`, `PortfolioPresets`, `PublicPortfolioReader`, `RegisterPortfolioView`, `PortfolioRetention`, `PortfolioImageReferences`
- **Interfaces**:
  - `TemplateCatalog.list()` / `TemplateCatalog.get(UUID publicId)` - CAT-01, CAT-02
  - `ApplyTemplate.apply(long ownerId, UUID templatePublicId)` - CAT-03, one transaction
  - `OwnPortfolioReader.getOrCreate(long ownerId)` - OWN-01. Creation is serialized per owner exactly as today: the owner's `_user` row is locked (`findByIdForUpdate`) before find-or-insert, so two concurrent first reads cannot dispute the `owner_id` unique. The created row's `template_id` is set to the system_default template it copies from, so the category filter (CUT-05) also matches portfolios nobody explicitly applied a template to
  - `SaveOwnPortfolio.save(long ownerId, PortfolioDocument doc)` - OWN-02 after DOC-02/DOC-03 validation
  - `PortfolioPresets.create/list/apply/delete(ownerId, ...)` - OWN-06 to OWN-09
  - `PublicPortfolioReader.read(String username)` - PUB-01, PUB-02, PUB-06. For an existing, active user with no portfolio row it creates through the same locked getOrCreate as the own read (the behavior of today's public reader) and then reads; 404 is only for a missing username or a disabled account
  - `RegisterPortfolioView.register(UUID portfolioPublicId, ...)` - PUB-05, the #879 rules unchanged, including issuance: when the visitor has no cookie, register mints the visitor id and returns it, and the controller answers with the `Set-Cookie` header, as today
  - `PortfolioRetention.deletePortfolioForUser(long userId)` - deletes the user's portfolio, presets and view rows (CUT-03); the privacy module's only portfolio entry point
  - `PortfolioRetention.consolidateViewsOlderThan(LocalDateTime cutoff)` - folds view detail into `portfolio_view_monthly` and deletes the detail, run by the daily purge (PUB-05)
  - `PortfolioImageReferences.documentImageUrls()` - every image reference inside every stored document (see Integration Points), for the media cleanup (CUT-04)
- **Dependencies**: `CurrentUserProvider` at the controller edge, the repositories, the media provider for uploads
- **Reuses**: The shape of today's `PortfolioTemplates`, `PublicPortfolioReader` and `RegisterPortfolioView`, rebuilt on the document

### PortfolioController (backend API)

- **Purpose**: The routes of the API surface table below; maps requests to use cases and responses through the response mapper.
- **Location**: `portfolio/api/controller/PortfolioController.java`, requests and responses under `portfolio/api/`, mapping in `portfolio/api/response/`
- **Interfaces**: The API surface table below
- **Dependencies**: The use cases; `DomainException` subclasses for the stable error codes
- **Reuses**: The controller and mapper conventions of the current module

### Document model and registry (frontend)

- **Purpose**: The TypeScript shape of the document and the registry that maps each component type to its renderer, its editor panel and its default properties.
- **Location**: `myportfy-frontend/src/features/portfolio/document/`
- **Interfaces**:
  - `ComponentRegistry[type] = { Renderer, EditorPanel, defaults }` - a type the registry does not know renders as nothing (RND-02) and cannot be created in the editor
- **Dependencies**: The document types shared by renderer, editor and API client
- **Reuses**: Nothing of `GenericTemplate`; its per-section renderers were read as the behavioral reference for the core component set

### DocumentRenderer (frontend)

- **Purpose**: Renders any document of the current version; read-only for the public page and previews, interactive in the editor.
- **Location**: `myportfy-frontend/src/features/portfolio/renderer/`
- **Interfaces**:
  - `<DocumentRenderer document mode="public" | "preview" | "edit" onComponentClick? />`
- **Dependencies**: The registry, the shared UI primitives; colors and fonts come only from the document theme (PUB-03)
- **Reuses**: The theme-isolation approach the current `GenericTemplate.theme-isolation.test.tsx` asserts, recreated against the renderer

### Editor (frontend)

- **Purpose**: The editing surface: canvas (the renderer in edit mode), the three libraries, and the click-to-open component panel. The layout follows the reference model João named on 2026-12-30 (the FlamePages builder, studied in Sources, with the My-Portfy identity in place of theirs): three zones. A top bar carries the portfolio name, the save state, the device switch (desktop, tablet, phone) with zoom, undo and redo, Preview and the save/publish action. A single left panel, switched by a tab header at its own top, carries Add (the libraries), Layers (the document's section and component tree, for finding and selecting), Appearance (the theme: ready palettes that recolor the whole page, the page colors by hex, and the curated typography list) and Page; there is no separate icon rail (João removed the rail from the proposal on 2026-12-30: the panel's own tabs replace it). Clicking the navbar in the canvas opens the navbar's panel: the variant library for the current placement, the logo, the links (add, remove, reorder, point at a section) and the call to action; choosing a variant changes only the navbar configuration and keeps the logo, links and call to action (EDT-03). The right side shows the properties of the clicked element only, with a breadcrumb (Page, Section, Component) and device tabs: the phone tab edits only the phone layout overrides of that element, never its content (EDT-07). The clicked section's or component's panel also carries its animation group (kind, duration, delay), the control surface of EDT-09.
- **Location**: `myportfy-frontend/src/features/portfolio/editor/`
- **Interfaces**:
  - `TemplateLibrary` - catalog list with live previews (EDT-02)
  - `NavbarLibrary` - variants across placements (EDT-03)
  - `NavbarPanel` - the navbar's own panel, opened by clicking the navbar: variant, placement, logo, links and call to action (EDT-03, EDT-05)
  - `SectionLibrary` - section types grouped by topic (EDT-04), plus "my blocks": sections the user saved as reusable blocks of their own
  - `ComponentPanel` - the one open panel, for the clicked component only (EDT-05), with the breadcrumb, the appearance/phone tabs of the reference layout and the animation group (EDT-09)
  - `AppearancePanel` - the document theme as palettes, page colors and typography (the theme half of DOC-01)
  - `LayersPanel` - the document tree for navigation and selection; it opens the clicked element's panel, it is not a second properties surface
  - `usePortfolioDocument` - the working copy, dirty state, the draft autosave, the Publish action and the version history with restore (EDT-06, OWN-02, OWN-11, OWN-12)
- **Dependencies**: DocumentRenderer, the API client, shared UI
- **Reuses**: The current editor's route and entry points, so bookmarks and navigation keep working

### API client (frontend)

- **Purpose**: The typed client for the new routes.
- **Location**: `myportfy-frontend/src/features/portfolio/api/portfolio.ts`
- **Interfaces**: `getMyPortfolio`, `saveMyPortfolio`, `listTemplates`, `getTemplate`, `applyTemplate`, `uploadPortfolioImage`, `getPortfolioByUsername`, `registerPortfolioView`, `listPresets`, `createPreset`, `applyPreset`, `deletePreset`
- **Dependencies**: The shared API layer (axios, error mapping)
- **Reuses**: The current client's function names where the meaning survives; the three uploads (photo, logo, card image) collapse into `uploadPortfolioImage`

---

## Data Models

### Relational schema

```sql
create table portfolio_template (
    id            bigint generated by default as identity primary key,
    public_id     uuid not null unique,
    name          varchar(80) not null,
    category      varchar(40) not null,
    description   varchar(255),
    document      jsonb not null,
    sort_order    integer not null default 0,
    system_default boolean not null default false,
    created_at    timestamp(6) not null,
    updated_at    timestamp(6) not null
);
-- exactly one system default, the template OWN-01 creates from
create unique index uq_portfolio_template_one_default
    on portfolio_template (system_default) where system_default;

create table portfolio (
    id             bigint generated by default as identity primary key,
    public_id      uuid not null unique,
    owner_id       bigint not null unique references _user (id),
    template_id    bigint references portfolio_template (id),
    document       jsonb not null,
    draft_document jsonb not null,
    published_at   timestamp(6),
    created_at     timestamp(6) not null,
    updated_at     timestamp(6) not null,
    disabled_at    timestamp(6),
    constraint ck_portfolio_document_size check (octet_length(document::text) <= 262144),
    constraint ck_portfolio_draft_size check (octet_length(draft_document::text) <= 262144)
);
-- `document` is the published document, the only one the public page
-- renders (PUB-01, OWN-11); `draft_document` is the editor's autosaved
-- working copy (OWN-02). A portfolio is born with both equal (OWN-01).

create table portfolio_version (
    id           bigint generated by default as identity primary key,
    public_id    uuid not null unique,
    portfolio_id bigint not null references portfolio (id),
    document     jsonb not null,
    created_at   timestamp(6) not null
);
create index idx_portfolio_version_portfolio on portfolio_version (portfolio_id, created_at desc);
-- one row per publish (OWN-11); restoring one loads it into the draft
-- (OWN-12). Retention is a later tuning question; the table is small
-- next to the documents themselves.

create table portfolio_preset (
    id          bigint generated by default as identity primary key,
    public_id   uuid not null unique,
    owner_id    bigint not null references _user (id),
    name        varchar(80) not null,
    document    jsonb not null,
    created_at  timestamp(6) not null,
    updated_at  timestamp(6) not null,
    disabled_at timestamp(6)
);
create index idx_portfolio_preset_owner on portfolio_preset (owner_id);
```

`portfolio_view` and `portfolio_view_monthly` are recreated with V59's columns, checks and unique indexes, with `portfolio_id` referencing `portfolio (id)` in place of `template_id`. The public read needs the owner's username and account state with the document: one projection query (portfolio joined to `_user`), inside the budget of 2 the project sets for portfolio reads.

### The document (JSONB)

One shape for `portfolio.document`, `portfolio.draft_document`, `portfolio_version.document`, `portfolio_template.document` and `portfolio_preset.document`:

```jsonc
{
  "version": 1,
  "theme": {
    "accentColor": "#5CEBAE",
    "backgroundColor": "#FFFFFF",
    "surfaceColor": "#FCFCFC",
    "textColor": "#101522",
    "headingColor": "#101522",
    "buttonColor": "#101522",
    "buttonTextColor": "#FFFFFF",
    "headingFont": "Montserrat",        // must pass AllowedPortfolioFont
    "bodyFont": "Open Sans",            // must pass AllowedPortfolioFont
    "containerWidth": "boxed",          // boxed | wide
    "sectionSpacing": "normal",         // compact | normal | wide
    "borderRadius": "rounded",          // square | rounded | pill
    "buttonStyle": "solid"              // solid | outline
  },
  "navbar": {
    "placement": "top",                 // top | bottom | left | right
    "variant": "standard",              // registry value; side placements add "expanding"
    "visible": true,
    "logo": {
      "kind": "text",                   // text | image | text-and-image
      "text": "Maria Silva",
      "imageUrl": null,                 // a media reference from the upload endpoint
      "imageAlt": "",
      "heightPx": 40,
      "alignment": "left"               // left | center | right
    },
    "links": [
      { "label": "Apresentação", "sectionId": "s1" },
      { "label": "Projetos", "sectionId": "s2" }
    ],
    "cta": { "label": "Fale comigo", "href": "#contato" }   // or null
  },
  "sections": [
    {
      "id": "s1",                       // stable string, unique in the document, assigned by the editor
      "type": "presentation",           // section registry below
      "title": "Apresentação",
      "visible": true,
      "props": {                        // per-type structured fields; only presentation defines them in v1
        "displayName": "Maria Silva",
        "headline": "Desenvolvedora full stack",
        "bio": "...",
        "photoUrl": "https://...",
        "photoAlt": "",
        "photoCrop": { "zoom": 1, "x": 50, "y": 50 }
      },
      "layout": {
        "alignment": "left",            // left | center | right
        "phone": { "alignment": "center" }   // optional; phone is the only per-width override in v1
      },
      "animation": null,                // or { "kind": "fade-up", "durationMs": 600, "delayMs": 0 } (EDT-09)
      "components": []
    }
  ]
}
```

A component:

```jsonc
{
  "id": "c1",                           // stable string, unique in the document
  "type": "heading",                    // component registry below
  "props": { "text": "Maria Silva", "level": 1 },
  "position": null,                     // or { "mode": "free", "x": 120, "y": 40, "widthPx": 320, "zIndex": 2 } (EDT-08)
  "animation": null                     // or { "kind": "fade-up", "durationMs": 600, "delayMs": 0 } (EDT-09)
}
```

**Section registry (v1)**: `presentation`, `about`, `projects`, `skills`, `experience`, `contact`, `posts`, `custom`. The library groups them by topic (EDT-04): presentation is its own topic and ships first; the rest follow the grouping the prototype work established. Each type has a default component set the editor inserts on add. The `posts` section renders the owner's posts at read time (the successor of today's POSTS section type and its featured-post items); its data is a reference, never a copy inside the document. Resolution is part of the read, defined here so no builder invents it: the `posts` component's `postIds` are post **publicIds** (never sequential ids, N2). When a read (public, own, or template preview) returns a document holding a `posts` component, the portfolio module resolves the references in one batched call through the content module's public API and adds a `resolvedPosts` object to the response, keyed by component id, each entry carrying exactly what the post card renders (publicId, title, image, author, counts), the same fields today's read joins in. A post that no longer exists is omitted (PUB-07). In a catalog template preview, the references resolve against the signed-in user's own posts, so the preview shows what their portfolio would show. Budgets: the public and own reads stay at 2 queries (the portfolio projection plus, only when a `posts` component is present, the one batched resolution).

**Component registry (v1)**. The registry is a closed list in code on both sides: the backend validator rejects a type it does not know (DOC-02), the frontend registry renders it. Adding a type is a code change in both registries plus the editor panel, never a data change. Every property of every type, with its requirement and bound (the validator enforces exactly this table; string bounds mirror the column lengths the flat model used):

| Component | Property | Type | Required | Bound |
| --- | --- | --- | --- | --- |
| heading | text | string | yes | 1 to 120 chars |
| heading | level | integer | yes | 1, 2 or 3 |
| text | text | rich text | yes | sanitized on save; length bounded by the document cap |
| image | url | URL | yes | http or https |
| image | alt | string | no | up to 255 chars |
| image | shape | enum | no | rectangle, rounded or circle; default rectangle |
| image | crop | object | no | {zoom 0.5 to 4, x 0 to 100, y 0 to 100} |
| button | label | string | yes | 1 to 40 chars |
| button | href | URL | yes | http, https or in-page anchor |
| button | style | enum | no | solid or outline; default solid |
| divider | variant | enum | yes | line, space or wave (registry value, grows by code change) |
| spacer | heightPx | integer | yes | 0 to 400 |
| social-links | display | enum | no | icons or icons-and-labels; default icons |
| social-links | items | array | yes | 1 to 12 items of {network (string, up to 40 chars), url (http or https)} |
| project-card | title | string | yes | 1 to 255 chars |
| project-card | subtitle | string | no | up to 255 chars |
| project-card | description | rich text | no | sanitized on save |
| project-card | imageUrl | URL | no | http or https |
| project-card | linkUrl | URL | no | http, https or in-page anchor |
| skill | label | string | yes | 1 to 80 chars |
| experience-item | title | string | yes | 1 to 255 chars |
| experience-item | subtitle | string | no | up to 255 chars |
| experience-item | description | rich text | no | sanitized on save |
| posts | mode | enum | yes | latest or featured |
| posts | postIds | array of UUID | only in featured mode | up to 24 post publicIds |
| posts | limit | integer | no | 1 to 24; default 6 |

Every component also carries the common fields of the component shape above: `id` (required, unique in the document), `position` (optional; when present {mode: free, x 0 to 10000, y 0 to 10000, widthPx 40 to 4000, zIndex 0 to 100}) and `animation` (optional; when present {kind: a registry value, durationMs 0 to 5000, delayMs 0 to 5000}). A section carries the same optional `animation` object with the same bounds; the renderer plays it when the section enters the viewport, which is the transition felt between sections as the page scrolls (EDT-09, raised by João on 2026-12-30 together with the scroll animations).

**Section shape.** Every section: `id` (required, unique in the document), `type` (required, a registry value), `title` (optional, up to 120 chars), `visible` (required boolean), `layout` (optional; `alignment` left, center or right; `layout.phone` the same fields, phone only), `components` (required array, up to 100 per section; the document holds at most 60 sections and 300 components in total, DOC-03). Only `presentation` defines `props`, all optional except where the renderer needs a fallback: `displayName` (up to 255 chars), `headline` (up to 255 chars), `bio` (rich text, sanitized on save), `photoUrl` (http or https), `photoAlt` (up to 80 chars), `photoCrop` ({zoom 0.5 to 4, x 0 to 100, y 0 to 100}).

**Navbar shape.** `placement` (required: top, bottom, left or right), `variant` (required registry value: standard, centered, minimal or floating on the top placement; standard on the bottom placement; standard or expanding on side placements), `visible` (required boolean), `logo` (required object: `kind` text, image or text-and-image; `text` up to 80 chars, required when kind includes text; `imageUrl` http or https, required when kind includes image; `imageAlt` up to 80 chars; `heightPx` 16 to 120; `alignment` left, center or right), `links` (array of up to 12 {label 1 to 40 chars, sectionId of a section in the same document}), `cta` (optional; {label 1 to 40 chars, href http, https or in-page anchor}).

**Theme shape.** All fields required except where a default is named: the seven colors are CSS hex colors; `headingFont` and `bodyFont` must pass `AllowedPortfolioFont`; `containerWidth` boxed or wide; `sectionSpacing` compact, normal or wide; `borderRadius` square, rounded or pill; `buttonStyle` solid or outline.

**Display content lives in the document.** Name, headline, bio and photo are the `presentation` section's `props`, not relational columns and not free components: they are structured fields with one meaning each, which is what makes the search extraction below deterministic. The editor edits them in the presentation section's panel, opened by clicking the section, under the same click-to-edit rule (EDT-05).

**Search projection (CUT-05), field by field.** Portfolio search today matches and returns the fields in the first column; the second column is the only source the new projection reads. Matchable text is taken from visible sections only, as today.

| Search uses today | Source in the new model |
| --- | --- |
| match: owner username | `_user.username` (relational, unchanged) |
| match and return: display name | `presentation` section `props.displayName` |
| match and return: headline (also the headline user search displays) | `presentation` section `props.headline` |
| match and return: bio | `presentation` section `props.bio` |
| return: photo | `presentation` section `props.photoUrl` |
| match: section titles | `sections[].title` of visible sections |
| match: item text (project titles and descriptions, skills, experience) | text-bearing props of the visible sections' components: `heading.text`, `text.text`, `project-card` title/subtitle/description, `experience-item` title/subtitle/description, `skill.label` |
| filter: template category (Q2, CUT-05) | `portfolio_template.category` of the portfolio's `template_id` |

The extraction runs in the portfolio module's projection (JSONB path expressions in the query), inside the search query budget; no search code reads the document's shape beyond this table.

### API surface

| Route | Who | In | Out | Status |
| --- | --- | --- | --- | --- |
| `GET /portfolios/templates` | signed-in | - | list of {publicId, name, category, description} | 200 |
| `GET /portfolios/templates/{publicId}` | signed-in | - | {publicId, name, category, description, document, resolvedPosts} | 200, 404 |
| `POST /portfolios/me/apply-template/{publicId}` | signed-in, confirmed email | - | own portfolio | 200, 403 EMAIL_NOT_CONFIRMED, 404 |
| `GET /portfolios/me` | signed-in | - | {publicId, templatePublicId, document (the draft), resolvedPosts, updatedAt, publishedAt, hasUnpublishedChanges} | 200 |
| `PUT /portfolios/me` | signed-in, confirmed email | {document} | own portfolio (the draft saved) | 200, 403 EMAIL_NOT_CONFIRMED, 422 PORTFOLIO_DOCUMENT_INVALID, 422 PORTFOLIO_DOCUMENT_TOO_LARGE |
| `POST /portfolios/me/publish` | signed-in, confirmed email | - | own portfolio (published) | 200, 403 EMAIL_NOT_CONFIRMED |
| `GET /portfolios/me/versions` | signed-in | - | list of {publicId, createdAt} | 200 |
| `POST /portfolios/me/versions/{publicId}/restore` | signed-in, confirmed email | - | own portfolio (the draft restored) | 200, 403, 404 |
| `POST /portfolios/me/images` | signed-in, confirmed email | multipart file + `kind` (photo \| logo \| image) | {url} | 200; the media pipeline's own errors otherwise |
| `GET /portfolios/me/presets` | signed-in | - | list of {publicId, name} | 200 |
| `POST /portfolios/me/presets` | signed-in, confirmed email | {name, document} | {publicId, name} | 201, 403, 422 |
| `POST /portfolios/me/presets/{publicId}/apply` | signed-in, confirmed email | - | own portfolio | 200, 403, 404 |
| `DELETE /portfolios/me/presets/{publicId}` | signed-in, confirmed email | - | - | 204, 403, 404 |
| `GET /portfolios/by-username/{username}` | public | - | {publicId, document, resolvedPosts} | 200, 404 |
| `POST /portfolios/{publicId}/views` | public | the visitor cookie, as today | - | 204 (with `Set-Cookie` when a visitor id was minted), 404 |

Query budgets (project rule): own read 1 query, public read 1, catalog list 1, apply 2 (read template, write portfolio) in one transaction, presets list 1; a read whose document holds a `posts` component spends 1 more on the batched resolution, inside the budget of 2 the project sets for portfolio reads. Every response shape gets a contract file; the list responses carry no document (CAT-01, OWN-06) because no list screen renders one.

### Migration plan

Versions continue from the last applied at build time (V68 when this spec was written); the order and content are fixed:

| Order | Content | Slice |
| --- | --- | --- |
| 1 | Create `portfolio_template` and `portfolio`; seed the catalog documents; exactly one seed marked system_default | S1 |
| 2 | Create the new `portfolio_preset` (the old table is `_portfolio_preset`, so there is no name collision; it drops at order 3) | S4 |
| 3 | Drop the old `portfolio_view`, `portfolio_view_monthly` and `_portfolio_preset`; create the new `portfolio_view` and `portfolio_view_monthly` on the new model | S10 |
| 4 | Drop `_template`, `_portfolio_section` and `_portfolio_section_items` | S11 |

No migration migrates portfolio data: João accepted the wipe, and the old rows are deleted by the drops. `_template_sections` is not in the plan because V55 already dropped it.

---

## Error Handling

On every write the checks run in this order, and a failed check writes nothing: authentication, then confirmed email (OWN-03), then payload size (DOC-03), then document validation (DOC-02), then the write. Errors are `DomainException` subclasses with the stable codes of the API table, translated by the global handler, as the project requires. Apply (CAT-03) and preset apply (OWN-07) are single transactions: read the source document, write the portfolio row, commit; any failure rolls the portfolio back to its previous document. Document parsing never trusts stored JSON blindly either: a stored document that fails validation on read is served as the system_default document and logged, so one corrupt row cannot take the public page down (the write path makes this unreachable in practice; the read path stays defensive).

---

## Must never

| # | Mechanism |
| --- | --- |
| N1 | Every own-portfolio and preset statement is owner-scoped in the repository (`owner_id` from `CurrentUserProvider`); no own-operation accepts an owner or portfolio identifier. OWN-05's tests run two users against every own route |
| N2 | Responses are built by the response mapper from projections that never select the sequential id; the contract tests of #927 pin the exact key set of each response. OWN-04 |
| N3 | Each migration's drop list is closed and enumerated in the migration file itself; the migration tests seed users and posts and assert their rows are unchanged after each migration runs. CUT-01, CUT-02 |
| N4 | The validator runs before any write, inside the same transaction, and the `ck_portfolio_document_size` check constraint is the second wall behind it. DOC-02, DOC-03 |
| N5 | The public response has no count field to expose (its contract pins {publicId, document, resolvedPosts}); view rows are write-only through the API, read by no response. PUB-05 |
| N6 | Apply touches only the portfolio row: the use case depends on the template repository and the portfolio repository and on nothing from account or content; CAT-03's test asserts the user's posts and profile are unchanged |
| N7 | The renderer takes colors and fonts only from the document's theme object; the portfolio subtree defines its own CSS variables and the app theme's dark-mode variables do not reach it. PUB-03's test renders the same document under both app modes |

---

## Risks & Concerns

| Concern | Location (file:line) | Impact | Mitigation |
| --- | --- | --- | --- |
| Other modules read the old tables directly today | `search/infrastructure/SearchRepository.java` (portfolio search over `_template`), `account/infrastructure/UserRepository.java` (native deletes on `_template`), `media/application/ImageCleanupService.java` (reference check on `_template`) | A missed consumer breaks, or reads dropped tables, at the removal slice | Consumers are mapped above and all switch in S10, before the drop in S11; the removal slice proves zero `_template` references left with a structural search (ast-grep) over the repo |
| The editor writes the old model between the public page switch (S5) and the editor switch (S7) | `routes/index.tsx`, the current editor under `features/portfolio/` | For that window, editing in the old editor changes data the new public page does not read | The slices land in sequence in the serial queue; in S5 the old editor's route redirects to the public page, so nobody can edit into the void; editing returns with the new editor in S7 |
| Deploy skew while a surface switches (back and front publish minutes apart on dev) | The switch slices S5, S7 and the removal S11 | A published frontend calling a removed route answers 404 during the window | Per-surface switch in one slice, route removal only in S11 after every consumer moved; dev only, `master` waits for João's review as always |
| H2 (tests) and PostgreSQL differ on JSONB syntax and operators | The migrations of the plan, the document mapping | A migration or mapping that passes on one database and fails on the other | S1 proves the mapping and runs the real migration scripts in the H2 suite; the design uses only the JSON surface both accept, and the one extraction (search headline) is covered by an integration test |
| Document schema evolution after launch | `PortfolioDocument` version field | A future version must not break portfolios written before it | The version is in the document from day one; saves accept only the current version, the renderer skips unknown components (RND-02), and a version bump ships with a document migrator |
| The home page template showcase is rebuilt on the real catalog | `routes/HomePage/index.tsx`, `TemplatesSection` | The surface stays where it is (João, 2026-12-30, Q4 in spec.md); only its source changes, from a hardcoded list to the catalog. A dedicated template library page with a rendered preview of each template is a later step, outside this feature |

---

## Tech Decisions (only non-obvious ones)

| Decision | Choice | Rationale |
| --- | --- | --- |
| JSONB mapping | Hibernate `@JdbcTypeCode(SqlTypes.JSON)` with a Jackson-typed document model | Native in Hibernate 6 (Spring Boot 3.4); no new dependency, per the project rule against dependencies without proven need |
| Display content | Name, headline, bio and photo live in the presentation section's `props`, not in relational columns and not in free components | They are content the editor edits by clicking the section; one named field per meaning keeps the search projection deterministic; relational columns keep identity and relations only (AD-001) |
| Origin template reference | `portfolio.template_id` is provenance: set on apply, never edited directly | It powers the category filter (CUT-05) without pretending the document still equals the template |
| Section and component ids | Stable strings assigned by the editor, unique inside the document | They are document-internal addresses (navbar links target section ids); database ids never enter the document |
| Image uploads | One endpoint, `POST /portfolios/me/images`, replaces the photo, logo and card-image uploads, with a `kind` parameter | The destination field is the document's business, but the validation profiles genuinely differ today and keep differing: photo and image kinds take the raster profile (PNG, JPG, WebP, EXIF stripped, width capped); the logo kind also accepts an SVG, sanitized on the server by the existing logo validation. One endpoint, two profiles, chosen by `kind` |
| Posts inside a portfolio | A `posts` component resolves the owner's posts at read time | The document holds a reference, never a copy, so the portfolio never shows a stale post (successor of today's POSTS section) |

> Project-level decisions of this design are AD-001, AD-002 and AD-003 in `.specs/STATE.md`.

---
