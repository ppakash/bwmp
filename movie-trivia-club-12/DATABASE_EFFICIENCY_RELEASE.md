# Database efficiency release

This release keeps the existing data model and atomic round-completion behavior. It does not introduce a maintained top-100 table or change leaderboard ranking rules.

## Supabase migration

Apply `supabase/migrations/004_database_efficiency.sql` after migration 003. Do not edit or rerun migration 003 as a substitute. Migration 004 replaces the round-completion and percentile functions and adds a combined authenticated leaderboard RPC.

## Changes

- `complete_trivia_round` serializes retries of the same submission key with a transaction-scoped advisory lock. Different submission keys are not serialized by this lock.
- Question validation and score calculation use one joined pass over the seven submitted answers.
- The seven `question_stats` increments are applied with one set-based upsert. The completed round and all aggregate updates remain in one transaction.
- Round insight metadata and aggregate counts are fetched in one joined API query. The insight query and percentile RPC run concurrently after the atomic save.
- The public Top 3 and Top 100 endpoints use separate shared server caches, each with a two-minute revalidation window. Personal rank remains separate and private.
- After an authenticated round commits, the API checks the player’s authoritative best-round rank. If the just-completed round becomes the player’s best round and their rank is within the Top 100, both shared leaderboard caches are immediately expired. Lower-scoring rounds by existing Top 100 players do not trigger needless refreshes. The next leaderboard request waits for fresh data; non-qualifying rounds do not invalidate either cache.
- Scheduled revalidation remains the safety net. Next cache revalidation deduplicates concurrent regeneration requests for the same cache key.
- The authenticated player rank is fetched from a separate private, uncached endpoint, so personal data can never enter the shared leaderboard cache.
- Percentile calculation uses one aggregate pass over the best score per registered player. Speed remains excluded from percentile.
- Cinema-wall initial rendering is deterministic. Randomization occurs after hydration; manual shuffle remains available.

## Invariants preserved

- Exactly seven distinct active questions per completed round.
- Score remains 0–7 and average correct-answer time remains the leaderboard tie-breaker.
- Round insertion and all question-stat updates are atomic.
- Submission-key idempotency is preserved and concurrent retries of the same key are serialized.
- Community insights exclude the current round and require at least ten historical attempts per exact question variant.
- Guest rounds contribute to community statistics but do not appear on the registered-player leaderboard.
- The leaderboard still derives from each registered player's best completed round. No top-100 materialized table is introduced.

## Verification still required in staging

The migration should be applied and tested in a staging Supabase project before production. In particular, test simultaneous retries with the same submission key, overlapping updates to popular question-stat rows, guest and authenticated submissions, percentile ties, and leaderboard results. Load-test results are not included in this release and must be measured separately.
