# E2E Post Prefetch Own Card Specification

**Approved**: 2026-12-31 - user: "Aprovo a spec da #1182, que corrige só o teste post-prefetch para mirar o card do próprio post, sem mudar o app."

Scope: Small (the E2E spec and its helpers file, one slice). Design and tasks skipped. Bug #1182: `e2e/post-prefetch.spec.ts:15` fails intermittently on the `mobile-chromium` Playwright project in CI and blocks unrelated PRs (#1172, #1180, #1189).

## Problem Statement

The journey "prefetch por intenção › hover no card antecipa o detalhe e o clique abre pronto" creates its own post and then hovers `page.locator('article').first()` on the shared `/feed`. CI runs the suite with 2 workers against one database, so another test can publish a newer post between `createPostViaApi` and the hover. The first card is then someone else's post: the hover prefetches that post, the listener that only counts `/posts/<own id>` sees 0 requests, and the poll fails with "Expected: > 0, Received: 0".

Evidence, run 52948180619 (job 163936566642), artifact `e2e-smoke-report`:

- Attempt 1: the page snapshot shows "Texto cortado e2e14jn71tx" (from `post-text-clamp.spec.ts`, running at the same time on the other worker) as the first card and the test's own post third. The trace hovers `article >> nth=0` and records `GET /api/posts/93233a93-...` and `/comments`: the prefetch ran on mobile, for the wrong post.
- Retry 1: the first card is "Foto quatro por cinco das interações e2e1a74lujp" (`profile-interactions-frame.spec.ts`); the trace records the prefetch of `a213337a-...`, not the test's post.
- The desktop run of the same test passed in the same job; it fails on mobile only because of where it lands in the schedule, next to tests that publish posts.

So the app prefetches on mobile as designed (the hover fires `pointerenter`; `onTouchStart` covers a real tap). The defect is in the test: it picks a card by position on a feed it does not own.

## Goals

- [ ] The journey hovers and opens the card of the post it created, whatever other posts the feed shows above it.
- [ ] The test keeps every guarantee it has today, on desktop and mobile.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Changing `usePostIntentPrefetch` or any app code | The app behaves as designed; the cause is the test's locator |
| Prefetch on viewport visibility or a different mobile trigger | Product decision, not needed to fix the bug |
| Other specs that use `article').first()` | They only assert that some card is visible, which a concurrent post does not break |
| `feed-cold-load.spec.ts` intermittent failure seen in the same run | Different test and cause; passed on retry |

---

## Must never

| # | Must never | Criterion |
| --- | --- | --- |
| N1 | The fix raises a timeout, adds a retry or skips the test on a project | PRE-04 |
| N2 | The test accepts a prefetch of another post as proof | PRE-01 |
| N3 | The test stops proving that nothing is fetched before the hover, or that the click opens the detail already loaded | PRE-02, PRE-03 |

## External behavior

None - test-only change; no third party involved.

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Where the defect is | The test, not the app | CI traces show the mobile hover prefetching the first card, which belonged to another worker's test | y - settled by the CI evidence |
| How the regression is made deterministic | The test itself publishes a newer post from a second author after its own post, so its card is never the first one | Reproduces the concurrent-publish race in every run; with the old `.first()` locator the test fails every time | y - settled by the evidence |
| Isolation from the shared feed | The journey reads the Seguindo feed (`/feed?scope=following`) of a visitor who follows only its two authors, set up with a `followViaApi` helper over the same `POST /users/follows/batch` the screen sends | In a local run with 4 workers next to `profile-interactions-frame` and `post-text-clamp`, the burst of posts pushed the test's card out of the rendered window of the Geral feed, so a title locator alone was not enough | y - settled by the evidence |
| Gesture on mobile | Keep `hover()` in both projects | It is the gesture the journey describes, and the CI trace shows it triggers the prefetch on the mobile project | y - settled by the codebase |

**Open questions:** none.

## Answers

- Standing order for the backlog, relayed by Marco on 2026-12-31: "sempre atue no backlog para nada ficar pending" - Out of scope (only #1182 is taken; PRE-01 to PRE-04)
- Decision to track the failure as a separate bug, relayed by Marco on 2026-12-31: "Pode rodar o job E2E smoke mais uma vez para o auto-merge seguir e abrir uma issue de bug separada para o post-prefetch." - PRE-01, PRE-04

## User Stories

### P1: Prefetch journey targets its own card ⭐ MVP

**User Story**: As a maintainer, I want the prefetch journey to hover and open the post it created, so that a post published by a parallel test never makes it fail, and a real prefetch regression still does.

**Acceptance Criteria**:

1. **PRE-01** WHEN a newer post from another author sits above the test's post in `/feed` and the visitor hovers the test's card THEN the system SHALL send at least one `GET` for the detail of the test's post
2. **PRE-02** WHILE the visitor has not hovered the card the system SHALL send no `GET` for the detail of the test's post
3. **PRE-03** WHEN the visitor clicks the title of the hovered card THEN the system SHALL show the detail dialog with the post's content
4. **PRE-04** The journey SHALL pass on the `desktop-chromium` and `mobile-chromium` projects with `--repeat-each=30` and the same 5000ms poll as today

**Independent Test**: Run `npx playwright test e2e/post-prefetch.spec.ts --repeat-each=30` on both projects; run it once against the old locator to see it fail.

---

## Sources

- #1182 - the bug, with the failing jobs
- Run 52948180619 job 163936566642 and run 52901399789 job 163781510929 - logs, page snapshots and traces of the mobile failures
- `myportfy-frontend/e2e/post-prefetch.spec.ts` - the journey
- `myportfy-frontend/src/features/feed/hooks/usePostIntentPrefetch.ts` - `pointerenter` with 75ms dwell and `touchstart`
- `myportfy-frontend/e2e/helpers.ts` - API setup helpers; `/users/me` returns the `publicId` the follow batch takes
- `myportfy-frontend/playwright.config.ts` - `desktop-chromium` and `mobile-chromium` (Pixel 7) projects

---

## Proofs and build

**Run e2e**: `cd myportfy-frontend && npx playwright test e2e/post-prefetch.spec.ts --reporter=list`
**Build**: `(cd myportfy-frontend && npm test && npm run build && npm run e2e:typecheck) && python3 scripts/check-no-emoji.py && python3 scripts/check-no-native-dialogs.py && python3 scripts/check-no-em-dash.py`
