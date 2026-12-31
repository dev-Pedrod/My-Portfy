# composer-view-chip-eye-only proofs

**HEAD**: 96324c60
**Tree**: clean
**Shell**: /usr/bin/bash -o pipefail
**Result**: 12 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| EYE-01 | `run frontend` | pass |
| EYE-02 | `run frontend` | pass |
| EYE-03 | `run frontend` | pass |
| EYE-04 | `run frontend` | pass |
| EYE-05 | `run frontend` | pass |
| EYE-06 | `run frontend` | pass |
| EYE-07 | `run frontend` | pass |
| EYE-08 | `run frontend` | pass |
| EYE-09 | `run e2e` | pass |
| EYE-10 | `run frontend` | pass |
| EYE-11 | `run frontend` | pass |
| Build | `(cd myportfy-frontend && npm test && npm run build) && python3 scripts/check-no-emoji.py && python3 scripts/ch` | pass |

## Output

`Run frontend` - exit 0

```
stderr | src/features/feed/components/PostModal/PostModal.gallery.test.tsx > PostModal - sincronização da galeria na edição (#560) > na edição, a galeria também fica abaixo do texto (#851)
Query data cannot be undefined. Please make sure to return a value other than undefined from your query function. Affected query key: ["post","post-7"]

stderr | src/features/feed/components/PostModal/PostModal.gallery.test.tsx > PostModal - sincronização da galeria na edição (#560) > sem mexer na ordem, salvar não chama a reordem
Query data cannot be undefined. Please make sure to return a value other than undefined from your query function. Affected query key: ["post","post-7"]

stderr | src/features/feed/components/PostModal/PostModal.gallery.test.tsx > PostModal - sincronização da galeria na edição (#560) > foto nova entra no fim e a ordem dela é a da faixa, sem reordem
Query data cannot be undefined. Please make sure to return a value other than undefined from your query function. Affected query key: ["post","post-7"]

stderr | src/features/feed/components/PostModal/PostModal.gallery.test.tsx > PostModal - sincronização da galeria na edição (#560) > foto nova entra no fim e a ordem dela é a da faixa, sem reordem
Query data cannot be undefined. Please make sure to return a value other than undefined from your query function. Affected query key: ["post","post-7"]

Not implemented: Window's scrollTo() method
Not implemented: Window's scrollTo() method
Not implemented: Window's scrollTo() method
```

`Run e2e` - exit 0

```
  ✓  3 [desktop-chromium] › e2e/post-composer-view-chip.spec.ts:196:3 › seletor de visibilidade só com o olho no composer › CHIP-10 EYE-10 editar publicação: o mesmo seletor só com o olho reflete a opção atual @smoke (4.0s)
  ✓  5 [mobile-chromium] › e2e/post-composer-view-chip.spec.ts:77:3 › seletor de visibilidade só com o olho no composer › CHIP-01 CHIP-02 CHIP-03 CHIP-04 CHIP-05 CHIP-06 CHIP-07 CHIP-08 CHIP-09 EYE-01 EYE-02 EYE-03 EYE-04 EYE-05 EYE-06 EYE-07 EYE-08 EYE-09 EYE-11 criar publicação: seletor só com o olho em todas as opções, publicar e persistir @smoke (5.1s)
  ✓  2 [desktop-chromium] › e2e/post-composer-view-chip.spec.ts:77:3 › seletor de visibilidade só com o olho no composer › CHIP-01 CHIP-02 CHIP-03 CHIP-04 CHIP-05 CHIP-06 CHIP-07 CHIP-08 CHIP-09 EYE-01 EYE-02 EYE-03 EYE-04 EYE-05 EYE-06 EYE-07 EYE-08 EYE-09 EYE-11 criar publicação: seletor só com o olho em todas as opções, publicar e persistir @smoke (5.3s)

  5 passed (8.9s)
(node:177205) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:177319) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:177320) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:177332) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:177326) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
```
