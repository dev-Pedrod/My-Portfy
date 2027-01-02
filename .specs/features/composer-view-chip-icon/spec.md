# Composer View Chip Icon-Only Specification

**Approved**: 2026-12-30 - user: "Aprovo a spec com as quatro recomendações e autorizo enviar a branch e abrir o pull request para a dev, sem merge."

Scope: Medium (one clear UI change, one slice). Design inline, tasks implicit.

## Problem Statement

In the "Criar publicação" modal, the author row shows the avatar, the author's name and username on the left. On the right sits the view counter visibility selector: a pill with the effective-state icon (open eye or closed eye), the current option text ("Padrão da conta", "Mostrar neste post" or "Ocultar neste post") and a chevron. Tapping it opens a panel with three options. The selector should show only the icon, without the option text.

## Goals

- [x] The selector shows only the effective-state icon and the chevron, without the option text.
- [x] The current option stays available to assistive technology and on hover/focus through the accessible name and a tooltip.
- [x] No other control or layout part of the modal changes.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Changing the three-state panel (options, hints, behaviour) | The change is the closed selector only |
| New icons for the options | No new icon is part of this change; see Q2 |
| The view counter visibility control on the post itself (author's eye in the post action area) | Not the selector in the composer header |
| Backend, API or persistence | Presentation change in the frontend only |

---

## Must never

| # | Must never | Criterion |
| --- | --- | --- |
| N1 | Another control or layout part of the modal is removed or changed | CHIP-05 |
| N2 | The option texts disappear from the open panel | CHIP-04 |

## External behavior

None - the change is presentation only in the frontend and touches no third party.

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Tooltip pattern | Custom tooltip in the style of the post view counter balloon (`ViewCount` Tip: light surface, border, card shadow), shown on mouse hover and keyboard focus, placed below the selector and aligned to its right edge | The product's own tooltip is that balloon; the `title` attribute is the browser's native tooltip. Below the selector because the modal scrolls and clips content above its top. No press-and-hold on touch, because the tap opens the panel | y - settled by the codebase |
| Tooltip text | "Contador de visualizações: <opção atual>", the same as the existing aria-label | One wording for sighted hover and screen readers | y - settled by the codebase |
| Touch target | Keep min-height 44px and set min-width 44px | Visual identity skill: minimum touch target 44px on mobile | y - settled by the project rule |

**Open questions:** none - Q1 to Q4 were answered on 2026-12-30 with the four recommendations (Answers).

## Answers

- Selector in the create post modal: "no modal de criar publicação. eu quero que essa opção tenha apenas o icone, sem a descrição." - criteria CHIP-01, CHIP-02
- Q1 to Q4, approval with the four recommendations (apply also in "Editar publicação"; keep the current icons; apply on desktop too; keep the chevron and the option texts in the open panel): "Aprovo a spec com as quatro recomendações e autorizo enviar a branch e abrir o pull request para a dev, sem merge." - criteria CHIP-10, CHIP-06, CHIP-03, CHIP-04; Must never N2


## User Stories

### P1: Icon-only visibility selector in the composer ⭐ MVP

**User Story**: As an author writing a post, I want the view counter visibility selector to show only its icon, so that the author row stays compact, while still knowing the current option through the accessible name, the tooltip and the open panel.

**Why P1**: It is the whole change.

**Acceptance Criteria**:

1. **CHIP-01** WHEN the author opens "Criar publicação" THEN the system SHALL show the view counter visibility selector with only the effective-state icon and the chevron, and without the option text
2. **CHIP-02** WHILE the post option is "Padrão da conta", "Mostrar neste post" or "Ocultar neste post" the selector SHALL show no option text
3. **CHIP-03** The selector SHALL keep the chevron (Q4)
4. **CHIP-04** WHEN the author opens the selector THEN the system SHALL show the three options with their texts "Seguir o padrão da conta", "Mostrar neste post" and "Ocultar neste post" (Q4)
5. **CHIP-05** The system SHALL keep every other control and layout part of the modal unchanged: title, close button, avatar, name, username, title field, character counter, toolbar, content and footer
6. **CHIP-06** WHILE the viewport is mobile (390px wide) or desktop (1440px wide) the selector SHALL show only the icon and the chevron (Q3)
7. **CHIP-07** The selector SHALL have the accessible name "Contador de visualizações: <opção atual>" and a tooltip with the same text, reflecting the current option
8. **CHIP-08** The selector SHALL shrink to fit the icon and the chevron and SHALL keep a touch area of at least 44px by 44px
9. **CHIP-09** WHEN the author picks an option in the panel and publishes THEN the system SHALL save the post with that option, as it does today
10. **CHIP-10** WHEN the author opens "Editar publicação" THEN the system SHALL show the same icon-only selector, reflecting the post's current option (Q1)

**Independent Test**: Open the composer as a signed-in user on mobile and desktop, check the selector shows icon and chevron only, hover or focus it to read the tooltip, open the panel and pick each option, and publish with one of them.

---

## Sources

- `docs/specs/feed-posts.md`, composer section (#1042) - the current selector: effective-state eye, post state text and chevron, opening the three-state panel
- `myportfy-frontend/src/features/feed/components/PostModal/EditorHeader.tsx` - the current selector markup, shared by create and edit
- `.agents/skills/visual-identity/SKILL.md` - 44px minimum touch target on mobile

---

## Proofs and build

**Run frontend**: `cd myportfy-frontend && npx vitest run src/features/feed/components/PostModal --reporter=verbose`
**Run e2e**: `cd myportfy-frontend && npx playwright test e2e/post-composer-view-chip.spec.ts --reporter=list`
**Build**: `(cd myportfy-frontend && npm test && npm run build) && python3 scripts/check-no-emoji.py && python3 scripts/check-no-native-dialogs.py && python3 scripts/check-no-em-dash.py`
