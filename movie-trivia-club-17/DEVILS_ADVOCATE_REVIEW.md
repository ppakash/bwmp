# Devil's-advocate review and approved corrections

## Critical correctness and security corrections

1. **Premature finalization:** `finalize_friends_room` now marks only questions whose server-side 20-second window elapsed as unanswered. It resolves all remaining questions only at the global deadline. A live question is never discarded by a routine state refresh.
2. **Answer-key exposure:** room-state question payloads now contain only question ID and badly worded plot. Correct movie title is returned only after that participant submits or times out on that question.
3. **Late submissions:** `submit_friends_answer` checks the server-side question start and deadline. It rejects a normal answer after 20 seconds, requires a selected movie for answered submissions, and computes `time_taken_ms` from server time rather than trusting the client.
4. **Guest catalogue:** Friends mode loads the public catalogue without requiring a Supabase Auth access token.
5. **Clock skew:** room state includes server time; the client estimates offset using request midpoint timing. The server remains authoritative for deadlines.
6. **Lock ordering:** answer submission and participant synchronization lock room before participant, matching room finalization and reducing deadlock risk.
7. **Question selection:** room creation selects random eligible questions before limiting the set and stores distinct IDs in fixed question columns.

## Reliability and lifecycle corrections

8. Results are snapshotted at room completion and reused throughout the results window.
9. The 15-second host reminder appears only while the host is alone in the room, avoiding false reminders when other participants have joined.
10. Explicit host cancellation broadcasts immediately. Stale-host cancellation uses the database clock and a dedicated RPC.
11. Room capacity is eight including the host. The join RPC locks the room and validates invitation credentials, waiting status and capacity atomically.
12. Registered participants use the username stored in `public.users`; guests use their entered display name and a room-scoped random credential.
13. Answered submissions cannot have a null movie. Ready changes are rejected after the room leaves waiting state.
14. Failed answer requests reset the timeout guard so the request can be retried. Duplicate submissions are idempotent through the participant/question uniqueness constraint and locked participant row.
15. Clipboard failure is surfaced; the WhatsApp invite action remains available.
16. Results now show participant count, podium, rankings, shared first-place winners and score out of the configured question count.
17. Other participants' question progress and completion state are not exposed during play.
18. The exact approved Solo saved-round community confirmation is restored and shown only after the save succeeds.
19. Movie cache is limited to ID and canonical title in both Solo and Friends.
20. Play with Friends is placed under Solo as a choice alongside Individual Quest, not as a separate game mode. Fan Battles remains Coming Soon and unclickable.

## Decisions applied

- Capacity: 8 including host.
- Completion: as soon as all participants finish; global deadline is the hard cap.
- Guest reconnection: same-tab session recovery.
- Tie-breaker: average correct-answer time; shared rank if still tied.

## Remaining verification, not code assumptions

- Live SQL execution, actual schema compatibility and RPC signatures must be checked in staging.
- Full type-check, ESLint and production build remain blocked until dependencies can be installed successfully.
- Public Realtime broadcast remains a residual infrastructure risk because guest-compatible private-channel authorization is not configured. Payloads contain no answer data; configure project-level abuse controls before public launch.
- In-process API throttling is best-effort only; configure distributed WAF/hosting rate limits.
- Real-device tests are still required for clock skew, feedback timing, simultaneous answers, disconnect/reconnect, the 60-second host rule, four-minute expiry and 3/5/7-question rounds.
- Performance targets have not been benchmarked and must not be reported as achieved.
