# Composer Suggestions Above verification

verified_sha: 69be672b7a963ccd77a35768c0fbfc41d4e6d7ba
**Verdict**: PASS
**Proofs**: `proofs.md` at 1701597a
**Verifier**: independent sub-agent (author != verifier)

## Findings

None - browser probes on the local stack (front of this HEAD built with `VITE_API_BASE_URL=/api` and served on a separate port, disposable users), in "Criar publicação" and "Editar publicação", at 1440x900 and 390x844: # and @ in the middle of the line, on a second line, on the first line and on the last line of a long text, marker near the right edge, chip and bold text before the marker, modal scrolled with the list open, short viewports (600 and 560px high) for the limited-height and below fallbacks, "Carregando" balloon with `/users/suggestions` held by `route`, empty and 500 responses, removing the @, leaving the field, arrows, Enter, Tab, Escape, click and tap, combobox attributes, and @ in a comment. Plus the diff `origin/dev..HEAD`, the new regression test run against `origin/dev` (9 of 12 fail there, 142 of 142 pass at HEAD) and `e2e/post-composer-suggestions.spec.ts` (7 passed, desktop and mobile).

Measured: the list and the balloon sit 4px above the line of the typed # or @, in a `position: fixed` portal on `body`, fully inside the viewport and not clipped by the modal; the left edge matches the character on desktop and is pushed left only as far as needed to stay inside the viewport on mobile, with the character still under the list. With little space above, the list stays above with its height limited (for example 82px) and internal scrolling; when less than one option fits, it opens 4px below the line. The balloon appears only for @, is replaced by the list, and disappears on empty result, error, deleted @ and blur. Comments keep the list below the field (`position: absolute`, inside its container) and show no balloon.

## Notes

- When the modal is scrolled so the marker leaves the visible area, the open list stays anchored to it and can end up partly or fully outside the viewport (for example mobile, marker at y 602 with viewport height 560: list from 418 to 598, bottom cut). The marker itself is then out of view too, so this is an edge of SUG-11 and N1, not the reported defect.
- Escape with the list open closes the whole composer, because the dialog handles Escape as well. It does the same with no list open and the handler is unchanged by this diff, so it matches "as today" (SUG-10).
- Picking an option leaves an extra empty `span.tag-chip` in the editor DOM next to the inserted chip. The insertion code in `RichTextEditor.tsx` is not changed by this diff.
- SUG-14: the regression test named #1179 fails on `origin/dev` because the list is not in a portal and opens below; 3 of its 12 cases (click insertion, # without balloon, comments) already pass on the old code, which is expected for unchanged behavior.
- Repository rules: all 6 commits authored and committed by dev-Pedrod, no co-author or AI mention; no backend or API file changed; emoji, native dialog and em dash guards pass; Prettier and `tsc --noEmit` pass; the E2E journey is new and tagged `@smoke`; the old absolute list stays only for comments, which still use it.
