# Composer View Chip Icon verification

verified_sha: 5f3ad03cfb4089c876de0bf6c0f3cd5e777713cb
**Verdict**: PASS
**Proofs**: `proofs.md` at 5f3ad03c
**Verifier**: independent sub-agent (author != verifier)

## Findings

None - browser probe on the local stack (create and edit, desktop 1440 and mobile 390: closed chip, hover, keyboard focus, open panel, each option, publish payload, reopen in edit) plus reading of the diff `origin/dev..HEAD`; the chip is 62x44px with two svgs and no visible option text, the accessible name and tooltip read "Contador de visualizações: <opção atual>" and follow the option, the tooltip settles at opacity 1 in navy inside the modal, the panel keeps the three option texts, and the post was saved with ONLY_AUTHOR after picking "Ocultar neste post".

## Notes

- CHIP-03 counts two `svg` elements (`PostModal.visibility.test.tsx` around line 176); it would still pass if the chevron were swapped for another icon. The chevron is in the markup (`EditorHeader.tsx` line 72) and in the screenshots.
- CHIP-08's unit test reads the `min-width`/`min-height` declarations from the styles source (`PostModal.visibility.test.tsx` lines 230-238) instead of measuring. The E2E measures the box, and the probe measured 62x44px on desktop and mobile.
- `ViewChipTip` sets no `transition`, but it inherits `transition: all` from the button, so the tooltip fades in. A screenshot taken during the fade looks faint; after settling, the text is navy rgb(16, 21, 34) on white.
- The tooltip sits over the "Título" label row. The spec places it below the selector on purpose, so this is expected.
- `proofs.md` is untracked, so `git status` shows `?? .specs/features/composer-view-chip-icon/proofs.md`. The gate asks for a clean tree; commit it with the specs.
- CHIP-10 in the E2E does not set the viewport itself; it relies on the desktop-chromium and mobile-chromium projects. The proofs tail lists 5 passed.
