# Round, results and high-score implementation

## Supabase migration

Apply `supabase/migrations/003_rounds_and_leaderboards.sql` in the Supabase SQL Editor after migrations `001_movie_trivia.sql` and `002_user_profiles_and_login_days.sql`.

The migration creates:

- `public.completed_rounds`: one row per completed seven-question round, including guest rounds. `round_id` is a global `BIGINT GENERATED ALWAYS AS IDENTITY` primary key. Gaps are expected and harmless.
- `public.question_stats`: one aggregate row per exact question variant, keyed by `question_id`. It stores total attempts and correct attempts only.

It also creates server-only RPCs for atomic round completion, the best-per-user all-time Solo leaderboard, a user's rank, and percentile calculation.

## Behaviour

- A round is submitted only after all seven questions have been answered or timed out and the player reaches Results.
- Exiting before Results writes nothing.
- The round row and all seven question-stat updates are committed in one PostgreSQL function transaction.
- A client-generated submission key makes retries idempotent, so a retried request cannot count the same round twice.
- The server verifies an authenticated Supabase access token. Guest submissions have `user_id = NULL`.
- Guest rounds contribute to question statistics but do not appear on the public leaderboard.
- The leaderboard displays one best round per registered user: highest score, then fastest average time across correct answers. Exact ties share a rank.
- Percentile uses score only and is calculated across registered players' best rounds. Speed is only a leaderboard tie-breaker.
- Community insights use exact question variants and exclude the current round from historical totals. A question is eligible only after at least 10 previous responses.
- No per-answer history table or detailed personal answer analytics is introduced.

## Category handling

The existing `public.categories` table and current `category_label` implementation are intentionally unchanged. This release does not introduce a category migration.

## Local verification

The TypeScript/TSX source was syntax-transpiled successfully. A full Next.js production build could not be run in this environment because npm dependencies could not be downloaded from the registry. Run `npm ci`, then `npm run build` in the project environment after applying the Supabase migration.
