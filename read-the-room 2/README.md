# The Movie Trivia Club — Solo MVP

A solo movie-trivia MVP adapted from the `Read The Room` Next.js project. It retains the original cream / black / red / green visual direction and replaces the old gameplay with badly worded movie plots.

## Locked MVP scope

- Solo mode only.
- Category selection.
- Ten questions per round.
- Fifteen seconds per question.
- Four multiple-choice answers per question.
- Immediate answer validation, including timeout handling.
- Final score and answer review.
- Play again.
- Fan Battles are displayed as **Coming soon** and cannot be entered.
- No login, official leaderboard, public ranking, or live matchmaking.

## Stack

- Next.js 16 / React 19 / TypeScript
- Tailwind CSS 4
- Supabase JS dependency and initial database planning retained for the next integration phase

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

The current solo prototype uses local sample data and does not require Supabase credentials. Scores are held only in the current browser session and are not saved as official results.

## Question-bank readiness

The included question bank is illustrative and contains only ten sample questions in total. A category is enabled only when it has at least ten questions, so the current starter bank makes **All** playable while the other categories remain disabled until their banks are populated. This avoids silently starting a shorter round when the agreed MVP promises ten questions.

Before public launch, expand and editorially review the question bank, then ensure every advertised category has at least ten questions. The current shuffle is client-side and intended only for casual prototype play.

## Supabase

Supabase is not connected to gameplay yet. We will create the project and agree the minimal schema before adding persistence. Authentication, official scoring, leaderboards and Fan Battles are explicitly out of scope for this MVP.
