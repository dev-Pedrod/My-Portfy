# composer-suggestions-above proofs

**HEAD**: 1701597a
**Tree**: clean
**Shell**: /usr/bin/bash -o pipefail
**Result**: 17 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| SUG-01 | `run frontend` | pass |
| SUG-02 | `run frontend` | pass |
| SUG-03 | `run frontend` | pass |
| SUG-04 | `run e2e` | pass |
| SUG-05 | `run frontend` | pass |
| SUG-11 | `run frontend` | pass |
| SUG-06 | `run frontend` | pass |
| SUG-07 | `run frontend` | pass |
| SUG-08 | `run frontend` | pass |
| SUG-12 | `run frontend` | pass |
| SUG-09 | `run frontend` | pass |
| SUG-10 | `run frontend` | pass |
| SUG-13 | `run frontend` | pass |
| SUG-14 | `run frontend` | pass |
| SUG-15 | `run e2e` | pass |
| SUG-16 | `run frontend` | pass |
| Build | `(cd myportfy-frontend && npm test && npm run build) && python3 scripts/check-no-emoji.py && python3 scripts/ch` | pass |

## Output

`Run frontend` - exit 0

```
Query data cannot be undefined. Please make sure to return a value other than undefined from your query function. Affected query key: ["post","post-7"]

stderr | src/features/feed/components/PostModal/PostModal.gallery.test.tsx > PostModal - sincronização da galeria na edição (#560) > na edição, a galeria também fica abaixo do texto (#851)
Query data cannot be undefined. Please make sure to return a value other than undefined from your query function. Affected query key: ["post","post-7"]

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
  ✓  6 [mobile-chromium] › e2e/post-composer-suggestions.spec.ts:203:3 › sugestões de # e @ acima da marcação no composer › SUG-01 SUG-02 SUG-04 SUG-06 SUG-15 #1179 editar publicação: listas acima da marcação e balão Carregando @smoke (2.5s)

  7 passed (11.4s)
(node:247614) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:247752) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:247760) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:247753) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:247754) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:248286) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
```
