# E2E Post Prefetch Own Card verification

verified_sha: 835d6b1c9a5798622ba68fba9c366cb2cc26f2ab
**Verdict**: PASS
**Proofs**: `proofs.md` at 36341be5
**Verifier**: independent sub-agent (author != verifier)

## Findings

None - read the diff `origin/dev...HEAD` (merge base a5120fc1; `origin/dev` has since moved to 6f1fc007), the spec and its approval, and ran the journey myself against the front built from this worktree and served on a separate port. `npx playwright test e2e/post-prefetch.spec.ts --repeat-each=30 --workers=2` passed 61 of 61 (30 desktop-chromium, 30 mobile-chromium, plus setup). A throwaway copy in /tmp of the new test with the old `page.locator('article').first()` locator failed on both projects with "Expected: > 0, Received: 0" at the detail-request poll, because the newer post of the other author is the first card.

Approval: the approved spec already records the isolation in "Assumptions & Open Questions" ("Isolation from the shared feed": Seguindo feed of a visitor who follows only its two authors, set up with `followViaApi`, confirmed y), so reading Seguindo stays within what was approved. The change touches only `e2e/post-prefetch.spec.ts`, `e2e/helpers.ts` and the spec folder; `git diff a5120fc1 HEAD -- myportfy-frontend/src` is empty, so the app did not change.

Guarantees kept: the request listener still counts only `GET` URLs containing `/posts/<own postId>`, so a prefetch of another post is not accepted (PRE-01, N2). `expect(detailRequests).toHaveLength(0)` still runs before the hover (PRE-02). The hover is still `card.hover()`, and the poll is still 5000ms and `toBeGreaterThan(0)` (PRE-01, PRE-04). The click is still on the title, and the dialog must show "Conteúdo antecipado pelo hover." (PRE-03). The card is found by the heading with the test's own title, and the test also asserts that the first article is the newer post, so the scenario of PRE-01 holds in every run.

Geral feed: the prefetch lives in `PostComponent` through `usePostIntentPrefetch` (`pointerenter` with 75ms dwell, `touchstart`), and the feed page renders both scopes through the same `VirtualPostList`, which renders `PostComponent`. The Seguindo feed exercises the same card and the same prefetch code, so moving the journey off Geral does not lose prefetch coverage that matters. What is no longer exercised is only the Geral listing itself, which is not what this journey checks.

## Notes

- PRE-01 to PRE-04 are met. PRE-04: 30 repeats per project with 2 workers, all passing, poll unchanged at 5000ms, no skip, fixme or retry added.
- `followViaApi` is a new E2E setup helper. It reads the target's `publicId` from `GET /users/me` and posts the same `/users/follows/batch` payload the screen sends; it throws if the result is DISCARDED. It is used only by this journey.
- Repository rules: the 4 commits are authored and committed by dev-Pedrod, with no co-author and no AI mention; no timeout was raised; emoji, native dialog and em dash guards pass; the test keeps `@smoke`.
