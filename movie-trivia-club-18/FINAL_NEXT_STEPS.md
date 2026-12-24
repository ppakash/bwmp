# Movie Trivia Club · Final handoff and next steps

## 1. Apply the database migrations

If migrations `001`–`004` are already applied to the Supabase project, only these two files are new:

1. `supabase/migrations/005_play_with_friends.sql`
2. `supabase/migrations/006_category_leaderboards.sql`

Recommended sequence:

1. Take a current database backup / confirm your normal Supabase backup point.
2. Apply both files to a staging project first, in the order above.
3. Confirm each SQL Editor run completes without errors.
4. Run the staging checklist in `DEVILS_ADVOCATE_REVIEW.md` before applying to production.
5. Apply the same two files to production only after staging passes.

Do not re-run migrations `001`–`004` if they are already applied. If they are not applied, apply the original migrations in numerical order first.

## 2. Confirm deployment environment variables

The current source expects these variables:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_URL`
- `SUPABASE_SECRET_KEY`

The secret key must remain server-side and must never be prefixed with `NEXT_PUBLIC_` or exposed to the browser.

## 3. Deploy the application

1. Replace the repository source with the contents of this ZIP.
2. Commit and push the changes to the GitHub repository connected to the Vercel project.
3. Confirm the Vercel build succeeds before promoting the deployment.
4. Check the deployed `/friends` route and the Solo → Play with Friends path.

## 4. Staging QA checklist

Test at least two devices / browsers, including a guest and a registered user:

- Create rooms with 3, 5 and 7 questions.
- Confirm the room never exceeds 8 participants including host.
- Attempt a wrong room code and expired/invalid invite.
- Confirm registered names come from the account profile and guests can choose a name.
- Confirm every player must be ready before host can start.
- Confirm everyone receives the same questions in the same order and starts on the shared countdown.
- Confirm question timer is 20 seconds and feedback lasts 2.5 seconds.
- Confirm late answers are rejected by the server.
- Disconnect during a question, reconnect in the same tab, and confirm no extra time is granted.
- Leave a participant disconnected until the global deadline and confirm their score is retained with unanswered questions.
- Confirm other players cannot inspect the answer key or each other's progress during play.
- Confirm the host reconnecting message and 60-second cancellation behaviour.
- Confirm all-finished early completion, tie handling, participant count, podium and four-minute results expiry.
- Confirm Individual Quest, Google sign-in, guest conversion, existing leaderboard, percentile and result-card sharing still work.

## 5. Performance and infrastructure checks

- Measure the agreed p95 targets on a mid-range phone and a typical Indian mobile connection.
- Configure distributed hosting/WAF rate limits for room creation and joining.
- Configure project-level Realtime abuse controls. The current public room channel carries only a room ID and timestamp because guests do not have Supabase Auth JWTs; do not enable private channels until guest-compatible authorization policies exist.
- Verify the 2.5-second feedback transition under real network latency.

## 6. Current verification caveat

The source archive passed ZIP integrity and TypeScript/TSX syntax transpilation. Full dependency installation timed out in this environment, so full TypeScript type-check, ESLint and Next production build are still unverified. Live Supabase migrations, Realtime delivery, browser QA and performance targets are also unverified. Do not treat this package as production-certified until those checks pass.
