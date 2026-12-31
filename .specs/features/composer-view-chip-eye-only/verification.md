# Composer View Chip Eye Only verification

verified_sha: 96324c60a3851bf6ff6aefb3938fc9ee017d9f4a
**Verdict**: PASS
**Proofs**: `proofs.md` at 96324c60
**Verifier**: self-verified (degraded - no sub-agent)

## Findings

None - browser probe on the local stack (create and edit, desktop 1440 and mobile 390: closed selector at rest, hover on desktop, keyboard focus, open panel, "Ocultar neste post") plus reading of the diff `origin/dev..HEAD`; the closed selector is 44x44px with one svg, no chevron, border 0px and transparent background, the hover background is rgb(239, 239, 239) (`surfaceMuted`), the keyboard focus outline is solid 3px rgb(14, 122, 79) (`focusRing`), the accessible name reads "Contador de visualizações: <opção atual>" and follows the option, the panel keeps the three option texts, and the edit modal shows the same eye-only selector.

## Notes

- EYE-01, EYE-03, EYE-04 and EYE-08 unit tests read the style declarations from the `styles.ts` source instead of measuring the rendered button. The E2E measures the box and the computed border, background, hover background and focus outline, and the probe measured the same values.
- EYE-02 checks that the closed selector has one svg and no chevron polyline. A different second icon would still be caught by the svg count.
- The tooltip still sits over the "Título" row, as before this change; it is out of scope in the spec.
