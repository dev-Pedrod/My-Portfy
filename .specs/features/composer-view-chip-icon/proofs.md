# composer-view-chip-icon proofs

**HEAD**: 5f3ad03c
**Tree**: clean
**Shell**: /usr/bin/bash -o pipefail
**Result**: 11 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| CHIP-01 | `run frontend` | pass |
| CHIP-02 | `run frontend` | pass |
| CHIP-03 | `run frontend` | pass |
| CHIP-04 | `run frontend` | pass |
| CHIP-05 | `run frontend` | pass |
| CHIP-06 | `run e2e` | pass |
| CHIP-07 | `run frontend` | pass |
| CHIP-08 | `run frontend` | pass |
| CHIP-09 | `run frontend` | pass |
| CHIP-10 | `run frontend` | pass |
| Build | `(cd myportfy-frontend && npm test && npm run build) && python3 scripts/check-no-emoji.py && python3 scripts/ch` | pass |

## Output

`Run frontend` - exit 0

```
Not implemented: Window's scrollTo() method
stderr | src/features/feed/components/PostModal/PostModal.gallery.test.tsx > PostModal - sincronização da galeria na edição (#560) > na edição, a galeria também fica abaixo do texto (#851)
Query data cannot be undefined. Please make sure to return a value other than undefined from your query function. Affected query key: ["post","post-7"]

Not implemented: Window's scrollTo() method
stderr | src/features/feed/components/PostModal/PostModal.gallery.test.tsx > PostModal - sincronização da galeria na edição (#560) > sem mexer na ordem, salvar não chama a reordem
Query data cannot be undefined. Please make sure to return a value other than undefined from your query function. Affected query key: ["post","post-7"]

stderr | src/features/feed/components/PostModal/PostModal.gallery.test.tsx > PostModal - sincronização da galeria na edição (#560) > foto nova entra no fim e a ordem dela é a da faixa, sem reordem
Query data cannot be undefined. Please make sure to return a value other than undefined from your query function. Affected query key: ["post","post-7"]

stderr | src/features/feed/components/PostModal/PostModal.gallery.test.tsx > PostModal - sincronização da galeria na edição (#560) > foto nova entra no fim e a ordem dela é a da faixa, sem reordem
Query data cannot be undefined. Please make sure to return a value other than undefined from your query function. Affected query key: ["post","post-7"]

Not implemented: Window's scrollTo() method
```

`Run e2e` - exit 0

```
  ✓  4 [desktop-chromium] › e2e/post-composer-view-chip.spec.ts:183:3 › seletor de visibilidade só com ícone no composer › CHIP-10 editar publicação: o mesmo seletor só com ícone reflete a opção atual @smoke (4.0s)
  ✓  5 [mobile-chromium] › e2e/post-composer-view-chip.spec.ts:73:3 › seletor de visibilidade só com ícone no composer › CHIP-01 CHIP-02 CHIP-03 CHIP-04 CHIP-05 CHIP-06 CHIP-07 CHIP-08 CHIP-09 criar publicação: seletor só com ícone em todas as opções, publicar e persistir @smoke (5.0s)
  ✓  2 [desktop-chromium] › e2e/post-composer-view-chip.spec.ts:73:3 › seletor de visibilidade só com ícone no composer › CHIP-01 CHIP-02 CHIP-03 CHIP-04 CHIP-05 CHIP-06 CHIP-07 CHIP-08 CHIP-09 criar publicação: seletor só com ícone em todas as opções, publicar e persistir @smoke (5.3s)

  5 passed (9.0s)
(node:113242) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:113356) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:113364) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:113357) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:113358) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
```
