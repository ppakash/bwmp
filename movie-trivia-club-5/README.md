# The Movie Trivia Club — Solo MVP

A solo movie-trivia MVP adapted from the `Read The Room` Next.js project. It retains the cream / black / red / green visual direction and uses free-text movie identification with strict canonical-title prefix autocomplete.

## Current product scope

- Solo mode is playable; Fan Battles are visible as Coming Soon.
- Entry offers Google sign-in (UI placeholder, not yet wired to Supabase Auth) and guest play. Guest play is fully available.
- The entry screen uses a rotating 3×3 collage wall of original, locally bundled cinematic illustrations.
- Entry, game mode, category selection, gameplay and results remain inside one persistent club-room frame.
- Category selection, ten questions per round, fifteen seconds per question.
- Free-text movie title input with canonical-title autocomplete. No multiple-choice options and no fuzzy/phonetic spelling correction.
- User must select a movie record from autocomplete before locking an answer.
- Final score, answer review and replay.
- Completed-round persistence, community question statistics, the all-time Solo high-score board and seven-question rounds are implemented in this release.
- Apply `supabase/migrations/003_rounds_and_leaderboards.sql` after migrations 001 and 002 before testing round saving or the leaderboard.

## Movie catalogue and question relationship

`movies` is the canonical movie master. Each movie has one canonical title, release year, original language, industry and verification status. `questions.movie_id` is a foreign key to `movies.id`. One movie can have multiple badly worded plot questions.

The local `data/movies.ts` and `data/questions.ts` are a ten-record prototype fixture only. They are not the production 20,000-title catalogue. The `/api/movies/search` route uses strict case-insensitive prefix matching (`title starts with query`) and returns only verified catalogue records when Supabase is configured. Without Supabase credentials, it searches the small local fixture so the interface can be tested.

## Data source and import

The migration is `supabase/migrations/001_movie_trivia.sql`. It creates the canonical movie table, linked question table, strict-prefix search function, indexes and restrictive RLS posture. It intentionally creates no browser-facing SELECT policies. Server routes use the server-only Supabase secret. `supabase/seed.sql` inserts ten development movies with stable UUIDs and ten linked example questions. Run this seed before importing a larger CSV so these prototype question references remain aligned. `scripts/import_movie_catalogue.py` imports a reviewed CSV in batches; it refuses rows that are not explicitly marked `verified`.

Wikidata structured data is CC0. Its official data-access guidance recommends using dumps for large result sets rather than sending large or repeated queries to the public query service. See:
- https://www.wikidata.org/wiki/Wikidata:Licensing
- https://www.wikidata.org/wiki/Wikidata:Data_access
- https://www.wikidata.org/wiki/Wikidata:Database_download

This project does not claim that a verified 20,000-title dataset has already been imported. The catalogue needs a deliberate extraction, deduplication and editorial verification pass before production. Use `data/movie-catalogue-import-template.csv` as the import shape and `scripts/import_movie_catalogue.py` to import a reviewed CSV. Do not mark imported records `verified` until their canonical title, year and original language have been checked.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Environment

Copy `.env.example` to `.env.local`. The project URL is already filled in. Paste your Supabase Secret key (`sb_secret_...`) into `SUPABASE_SECRET_KEY`. This key is server-only, bypasses RLS, and must never be exposed through a `NEXT_PUBLIC_` variable or committed to GitHub. The app does not need the publishable key for its current server-mediated database access.

## Important implementation status

- The UI prototype uses local question and movie fixtures, so its score is client-side and is not tamper-resistant.
- The Supabase migration and server-side catalogue autocomplete route are prepared, but the production question delivery and server-side answer-validation endpoints still need to be implemented before public launch.
- The catalogue import is not yet populated with 20,000 records.

## Cinema wall assets

The rotating entry collage uses 18 original SVG illustrations bundled in `public/cinema-wall/`, with a manifest at `data/cinema-wall-assets.json`. The app chooses nine distinct assets per page load. These are original cinematic mood cues, not copyrighted movie stills or posters. See `CINEMA_WALL_ASSETS.md` for the sourcing and licensing policy.

## Vintage cinema UI refresh

The current UI uses a full-screen, locally bundled 27-image vintage screen-print wall behind a stationary parchment game panel. The three image rows move continuously from left to right at staggered speeds. The motion is disabled when the visitor has `prefers-reduced-motion` enabled.

- Artwork files: `public/cinema-wall/cinema-01.webp` through `cinema-27.webp`
- Artwork index: `data/cinema-wall-assets.json`
- Artwork and visual implementation notes: `CINEMA_WALL_ASSETS.md` and `UI_REFRESH_RELEASE_NOTES.md`

The gameplay flow, Supabase question API, strict movie-prefix autocomplete, and Google login entry are retained. For Google OAuth, complete the callback in the same browser profile that started the login. The callback page explicitly exchanges the PKCE code for a session.


## Completed rounds and high scores

Apply `supabase/migrations/003_rounds_and_leaderboards.sql` in the Supabase SQL Editor after the existing migrations. It creates `public.completed_rounds` and `public.question_stats`, plus server-only RPCs for atomic round completion, best-per-user rankings and percentile calculation. Guest rounds are stored with a NULL `user_id` and contribute to question statistics, but are excluded from the leaderboard. A round is saved only after all seven questions have been answered or timed out.
