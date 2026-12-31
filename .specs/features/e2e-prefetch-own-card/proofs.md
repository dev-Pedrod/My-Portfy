# e2e-prefetch-own-card proofs

**HEAD**: 36341be5
**Tree**: clean
**Shell**: /usr/bin/bash -o pipefail
**Result**: 5 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| PRE-01 | `run e2e` | pass |
| PRE-02 | `run e2e` | pass |
| PRE-03 | `run e2e` | pass |
| PRE-04 | `run e2e` | pass |
| Build | `(cd myportfy-frontend && npm test && npm run build && npm run e2e:typecheck) && python3 scripts/check-no-emoji` | pass |

## Output

`Run e2e` - exit 0

```
Running 3 tests using 2 workers

  ✓  1 [setup] › e2e/auth.setup.ts:30:1 › seed e autenticação salva (2.4s)
  ✓  3 [desktop-chromium] › e2e/post-prefetch.spec.ts:22:3 › prefetch por intenção › hover no card antecipa o detalhe e o clique abre pronto, mesmo com post mais novo acima (PRE-01, PRE-02, PRE-03, PRE-04) @smoke (2.9s)
  ✓  2 [mobile-chromium] › e2e/post-prefetch.spec.ts:22:3 › prefetch por intenção › hover no card antecipa o detalhe e o clique abre pronto, mesmo com post mais novo acima (PRE-01, PRE-02, PRE-03, PRE-04) @smoke (3.0s)

  3 passed (6.5s)
(node:411217) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:411336) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:411335) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
```
