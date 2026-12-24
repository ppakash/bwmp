# Consolidated release checklist

## Implemented in code

### Database and leaderboard
- [x] Preserve atomic `complete_trivia_round` transaction and seven question-stat updates through migration 004.
- [x] Keep best-round ranking and average-correct-time tie-breaker.
- [x] Add independent shared server caches for public Top 3 and Top 100.
- [x] Set scheduled revalidation to 120 seconds for both caches.
- [x] After a round commits, check the player's authoritative best-round rank.
- [x] Invalidate both shared caches only when the just-completed round becomes the player's best and the resulting rank is within the Top 100.
- [x] Do not invalidate for a lower-scoring round that leaves an existing best round unchanged.
- [x] Keep personal rank in a separate private, uncached endpoint.
- [x] Use blocking cache expiry (`expire: 0`) so the next leaderboard request regenerates instead of treating stale data as current.
- [x] Provide a retryable leaderboard error state if the fresh request fails.

### Result sharing
- [x] Add result sharing after round save completes or fails, so the locally completed score can still be shared.
- [x] Generate a 1080 × 1350 PNG using nine unique random images selected from the existing 27 cinema-wall assets.
- [x] Use a balanced central translucent parchment panel with the score as the visual hero.
- [x] Include category, site host and confirmed Top 100 rank when available.
- [x] Add Download Result Card on desktop and mobile.
- [x] Desktop has an explicitly labelled “Share on X” action that opens a pre-filled X post.
- [x] Mobile Share Your Result uses the native share sheet and shares the image when supported.
- [x] Add mobile WhatsApp image sharing where native file sharing is supported, with text-link fallback.
- [x] Add mobile Instagram Story handoff with image download fallback.
- [x] Add mobile X sharing.

### Admit More
- [x] Add the horizontal perforated ticket to Welcome and Game Mode landing states.
- [x] Use “ADMIT MORE” and “(Share with friends)”.
- [x] Open WhatsApp with a pre-filled invitation and current site URL.
- [x] Let WhatsApp handle one or multiple recipients.
- [x] Provide copy/prompt fallback if the WhatsApp handoff is blocked.

### Existing visual integrity
- [x] Preserve the existing 27 cinema-wall images and shuffle animation.
- [x] Keep deterministic initial cinema-wall rendering and randomize only after hydration.

## Verification still required
- [ ] Apply `supabase/migrations/004_database_efficiency.sql` in staging, then production after staging validation. No new schema migration was required for the cache tags or social features.
- [ ] Run lint, `tsc --noEmit`, and production build in a fully installed dependency environment.
- [ ] Test a qualifying player moving into/improving within the Top 100 and confirm the next leaderboard request waits for and displays the regenerated shared board.
- [ ] Test non-qualifying rounds and confirm they do not invalidate the shared caches.
- [ ] Test cache regeneration failure and retry behaviour.
- [ ] Test desktop Chrome: X intent, PNG download, Admit More WhatsApp Web handoff.
- [ ] Test iPhone Safari: native image sharing, Instagram/WhatsApp handoff, PNG download.
- [ ] Test Android Chrome: native image sharing, Instagram/WhatsApp handoff, PNG download.
- [ ] Inspect the final exported card on real devices for crop, font rendering, balance and legibility.

## Environment note

The source files were syntax-transpiled successfully during this preparation. Full lint, TypeScript type-checking and production build could not be completed because the package installation did not finish in this environment. Real Supabase behaviour and real-device sharing also remain to be tested.


## First-pass Changes 01–08 implementation
- [x] Individual Quest timer: 20 seconds per question.
- [x] Answer feedback: 2.5 seconds; incorrect answers reveal the correct movie title.
- [x] In-memory verified movie catalogue for local prefix autocomplete.
- [x] Guest-only Back to Welcome navigation.
- [x] Active Solo categories limited to All Movies, Bollywood and Hollywood; counts hidden.
- [x] Game → Category leaderboard selectors and independent category boards.
- [x] Play with Friends route, room creation/joining, ready/start flow, question assignment, immediate answers, lazy timeout recovery and room results.
- [x] Performance-oriented indexes, transactions, server validation, room broadcasts, compact state and aggregated results query included in first-pass source.
- [ ] Apply migrations 005 and 006 in staging and validate against the live schema.
- [ ] Run lint, TypeScript and production build after dependencies install.
- [ ] Complete the devil’s-advocate review and fix findings.
- [ ] Benchmark all agreed p95 performance targets on a mid-range phone and typical Indian mobile connection.
