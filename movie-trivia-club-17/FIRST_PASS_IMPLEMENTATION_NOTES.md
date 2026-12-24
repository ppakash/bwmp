# Movie Trivia Club · Final implementation candidate

This package contains the first-pass work plus the devil's-advocate corrections approved on 24 December 2026. It is a source package for staging validation, not a claim that the live Supabase project or production deployment has been tested.

## Changes 01–07

- Welcome headline uses the existing darker ink color; layout, font, size and placement remain unchanged.
- Individual Quest uses a 20-second timer and 2.5-second feedback transition for all seven questions. Incorrect answers reveal the correct title; Q7 uses the round-complete message.
- The movie catalogue API and browser cache now carry only `id` and `canonical_title`. It is fetched once and filtered locally. No fuzzy matching or persistent browser storage is used.
- Guest-only Back to Welcome navigation remains on Game Mode selection.
- Only All Movies, Bollywood and Hollywood are selectable. The catalogue count is not displayed.
- Leaderboards use Game → Category selection. All Movies is an independent category board. Future game options remain disabled until those games exist.
- The Game Mode screen retains the approved two-card structure: Solo / Badly Worded Plots and Community / Fan Battles (Coming Soon). Play with Friends is a second path inside Solo, alongside Individual Quest.

## Change 08 · Play with Friends

- Solo offers Individual Quest or Play with Friends.
- Host selects All Movies, Bollywood or Hollywood and 3, 5 or 7 questions.
- Room creation, question assignment and host participant creation are atomic.
- Room capacity is eight participants including the host. Joining is an atomic server-side operation that validates invite token, room code, room state and capacity.
- Host is ready by default. Other players explicitly mark ready. Host starts only when all joined participants are ready.
- One server timestamp anchors the synchronized three-second start. Browser timers use a measured server/client clock offset.
- All players receive the same questions in the same order. Correct movie titles are not included in the pre-answer question payload.
- Answers are persisted individually. The server validates the current question and the 20-second deadline using its own timestamp, calculates correctness and records server-derived answer time. Client time is not trusted.
- Timeout records are written only after the question deadline. State refreshes cannot mark a live question unanswered.
- Missed questions are resolved lazily on reconnect or another room-state request. No per-second background jobs are used.
- The room completes as soon as every participant has completed the configured number of questions, with the global deadline as a hard cap. A participant who disconnects remains in the results and receives unanswered records for missed questions.
- Host disconnect before start shows HOST RECONNECTING to other participants. The database clock cancels the room after 60 seconds without host activity. Explicit host leave cancels immediately and broadcasts the change.
- During gameplay, other participants' answers and progress are hidden. Room-level broadcast events contain only room ID and timestamp.
- Results are calculated once and stored as a JSON snapshot. Results include participant count, winner(s), podium and full rankings. Ties use score, then average server-recorded correct-answer time, with shared rank if still tied.
- Results expire four minutes after completion. Historical room, participant and answer records are retained.
- Guest credentials are random room-scoped tokens stored hashed in the database; the browser stores the credential in sessionStorage for same-tab recovery. Registered players use their account username snapshot.
- A clipboard failure leaves the WhatsApp invitation action available. Basic in-process request throttling is applied to room creation and joining.

## Database migrations

Run in order in a staging Supabase project, after confirming migrations 001–004 are already applied:

1. `supabase/migrations/005_play_with_friends.sql`
2. `supabase/migrations/006_category_leaderboards.sql`

Do not run these against production until both have succeeded in staging and the verification checklist has passed. The migrations were not executed against the user's live Supabase project in this environment.

## Verification status

- ZIP archive integrity: verified when packaged.
- TypeScript/TSX transpilation: 18 source files parsed with zero syntax diagnostics.
- Full TypeScript type-check: blocked because dependency installation timed out and the partial `node_modules` tree lacks required type packages.
- ESLint: not run successfully for the same dependency-installation reason.
- Next production build: not verified.
- PostgreSQL migration execution and RPC behaviour: not verified against a live/staging Supabase instance.
- Browser, multi-device, Realtime, concurrency, mobile and performance benchmark QA: not run.

## Deployment / infrastructure items to verify

- The Realtime room channel is public because guests do not have Supabase Auth JWTs. Its payload is deliberately non-sensitive (room ID and timestamp only), but public-channel broadcast spam cannot be fully controlled by the application route. Configure and verify project-level Realtime abuse/rate controls before public launch. Do not switch to private channels without implementing guest-compatible room authorization policies.
- The in-process create/join throttle is best-effort and is not a distributed rate limiter in serverless deployments. Add hosting/WAF rate limiting before public launch.
- The 2.5-second feedback display and server-scheduled next-question start should be checked under real mobile network latency. Server deadlines remain authoritative; no extra time is granted on reconnect.
- Verify migration compatibility against the actual live schema before applying. This package was built against the schema represented in migrations 001–004.
