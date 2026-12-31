# Composer View Chip Eye Only Specification

**Approved**: 2026-12-30 - user: "Aprovo a spec do seletor só com o olho, pode implementar e abrir o PR"

Scope: Medium (one clear UI change, one slice). Design inline, tasks implicit. New feature that supersedes CHIP-03 and CHIP-08 of `composer-view-chip-icon` (#1171, PR #1172).

## Problem Statement

After #1171 (PR #1172), the view counter visibility selector in the "Criar publicação" and "Editar publicação" modals shows the effective-state eye and a chevron inside a bordered pill. The selector should show only the eye, without the chevron, the border and the background at rest.

## Goals

- [ ] The closed selector shows only the effective-state eye: no chevron, no border, no background at rest.
- [ ] The touch area stays at least 44px by 44px, with a light `surfaceMuted` background on hover and the `focusRing` outline on keyboard focus.
- [ ] The accessible name, the tooltip and the three option texts in the open panel stay as they are.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Changing the three-state panel (options, hints, behaviour) | The change is the closed selector only |
| The view counter visibility control on the post itself | Not the selector in the composer header |
| Backend, API or persistence | Presentation change in the frontend only |
| The tooltip position over the "Título" row on mobile | Existing behaviour, not part of this change |

---

## Must never

| # | Must never | Criterion |
| --- | --- | --- |
| N1 | Another control or layout part of the modal is removed or changed | EYE-07 |
| N2 | The option texts disappear from the open panel | EYE-05 |
| N3 | The chevron stays in the closed selector | EYE-02 |

## External behavior

None - the change is presentation only in the frontend and touches no third party.

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Hover background token | `surfaceMuted` | Named in the request; exists in the light and dark themes | y - settled by the request |
| Focus outline | `0.3rem solid focusRing`, offset `0.2rem`, the same as the modal close button | Existing focus pattern of the header | y - settled by the codebase |
| Eye position inside the 44px area | Centered, as in the variant B prints | The chosen variant was shown centered | y - settled by the chosen prints |
| Hover on touch devices | Hover background only under `(hover: hover)` | Avoids a sticky hover after a tap | y - settled by the codebase pattern |

**Open questions:** none.

## Answers

- Design choice between the current selector, variant A (no border, with chevron) and variant B (eye only, no border), made on the comparison prints: "Vai com a B, só o olho" - criteria EYE-01, EYE-02, EYE-03, EYE-04; Must never N3

## User Stories

### P1: Eye-only visibility selector without border ⭐ MVP

**User Story**: As an author writing a post, I want the view counter visibility selector to show only the eye, without chevron and border, so that the author row stays clean, while still knowing the current option through the accessible name, the tooltip and the open panel.

**Why P1**: It is the whole change.

**Acceptance Criteria**:

1. **EYE-01** WHEN the author opens "Criar publicação" THEN the system SHALL show the view counter visibility selector with only the effective-state eye, without border and without background at rest
2. **EYE-02** The closed selector SHALL NOT show the chevron
3. **EYE-03** WHILE the pointer hovers the selector on a device with hover the selector SHALL show the `surfaceMuted` background
4. **EYE-04** WHEN the selector receives keyboard focus THEN the selector SHALL show the `focusRing` outline
5. **EYE-05** WHEN the author opens the selector THEN the system SHALL show the three options with their texts "Seguir o padrão da conta", "Mostrar neste post" and "Ocultar neste post"
6. **EYE-06** The selector SHALL have the accessible name "Contador de visualizações: <opção atual>" and a tooltip with the same text, reflecting the current option
7. **EYE-07** The system SHALL keep every other control and layout part of the modal unchanged: title, close button, avatar, name, username, title field, character counter, toolbar, content and footer
8. **EYE-08** The selector SHALL keep a touch area of at least 44px by 44px
9. **EYE-09** WHILE the viewport is mobile (390px wide) or desktop (1440px wide) the selector SHALL show only the eye
10. **EYE-10** WHEN the author opens "Editar publicação" THEN the system SHALL show the same eye-only selector, reflecting the post's current option
11. **EYE-11** WHEN the author picks an option in the panel and publishes THEN the system SHALL save the post with that option, as it does today

**Independent Test**: Open the composer as a signed-in user on mobile and desktop, check the selector shows only the eye without border, hover it, focus it by keyboard, open the panel and pick each option, publish, and reopen in edit.

---

## Sources

- #1171 and PR #1172 - the current selector: eye and chevron inside a bordered pill, tooltip and accessible name
- Comparison prints of the current selector, variant A and variant B, mobile and desktop - variant B chosen
- `myportfy-frontend/src/features/feed/components/PostModal/EditorHeader.tsx` and `styles.ts` - selector markup and styles, shared by create and edit
- `.agents/skills/visual-identity/SKILL.md` - 44px minimum touch target on mobile

---

## Proofs and build

**Run frontend**: `cd myportfy-frontend && npx vitest run src/features/feed/components/PostModal --reporter=verbose`
**Run e2e**: `cd myportfy-frontend && npx playwright test e2e/post-composer-view-chip.spec.ts --reporter=list`
**Build**: `(cd myportfy-frontend && npm test && npm run build) && python3 scripts/check-no-emoji.py && python3 scripts/check-no-native-dialogs.py && python3 scripts/check-no-em-dash.py`
