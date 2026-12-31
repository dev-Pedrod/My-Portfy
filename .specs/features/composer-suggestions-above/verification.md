# Composer Suggestions Above verification

verified_sha: 6a7ca61ae55343842496b8425fc4e7edddc7af55
**Verdict**: PASS
**Proofs**: `proofs.md` at b562f550
**Verifier**: independent sub-agent (author != verifier)

## Findings

None - browser probes on the local stack against `origin/dev` (60181188) and this HEAD, front of each built with `VITE_API_BASE_URL=/api` and served on separate ports, disposable users, in "Criar publicação" and "Editar publicação", at 1440x900 and 390x844: # at the start of the first line; # and @ at the start of the second line after Enter and after Shift+Enter, with the "Carregando" balloon held by `route` and then the user list; # in the middle of the line; # at the start of a third line and in the middle of a third line; @ at the start of a new line after a bold previous line; and @ in a comment. Plus the diff `origin/dev..HEAD`, the regression test run on `origin/dev` and at HEAD, and `e2e/post-composer-suggestions.spec.ts` at HEAD.

SUG-17: at HEAD the list and the balloon sit 4px above the line of the # or @ at the start of a new line, with the left edge on the character (desktop) or pushed left only to stay in the viewport (mobile), in all four create/edit and desktop/mobile combinations, after Enter (`<div>` or `<p>`) and after Shift+Enter (`<br>`). On `origin/dev` the same probe measured the list and the balloon 28px above that line (37.6px after Enter in edit, where the new `<p>` adds margin), and on desktop the left edge 201px to the right, at the end of the previous line. The regression cases for SUG-17 fail on `origin/dev` (2 failed, 13 passed of 15) and all 15 pass at HEAD.

Regression of SUG-01 to SUG-16: first line start, middle of the line and third line keep 4px above the marker; the balloon appears only for @ and is replaced by the list; comments keep the list below the field (`position: absolute`, parent `DIV`) with no balloon, on desktop and mobile. The E2E journey passed 11 of 11, including the four new SUG-17 cases, and the mentions, rich-text and PostModal unit suites passed 145 of 145.

## Notes

- The earlier `verification.md` (verified_sha 69be672b) judged the first implementation. This report is the round for the new-line fix requested after the published test.
- A # typed right after a word with no space, at the start of a new line ("palavra" + Enter + "#"), opens no list, on this HEAD as before. The trigger requires whitespace before the marker, and the line break is not counted as text. Placement is not involved.
- Issues already present before this fix and left for separate issues, not counted here: the line break disappears when an option is picked at the start of a line, Enter with the list open picks the option, and the comment list sits behind the next post.
- Repository rules: the 3 commits are authored and committed by dev-Pedrod, with no co-author and no AI mention; no backend or API file changed; emoji, native dialog and em dash guards pass; Prettier and `tsc --noEmit` pass; the E2E journey gained the SUG-17 cases tagged `@smoke`.
