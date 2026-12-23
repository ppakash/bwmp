# Catalogue update: 40-title starter set

## Changes
- Fixed `getMovie()` by importing `movieCatalogue` from `data/movies.ts`.
- Expanded the local development autocomplete catalogue from 10 to 40 canonical-title records.
- Expanded `supabase/seed.sql` with the same 30 additional movie records.
- Kept the 10 existing trivia questions. The additional 30 films are valid autocomplete candidates, not yet question answers.

## Important
The 40 records are a manually curated development starter catalogue, not a claim of a complete or independently audited global film database. Review canonical titles, years, language and industry before public launch.

## Apply the updated seed
If you already ran the previous `supabase/seed.sql`, run the updated seed again in the Supabase SQL Editor. The movie insert is idempotent against the catalogue's unique title/year/language/industry constraint, and the question insert avoids duplicate plot rows.

If you have not applied `001_movie_trivia.sql` yet, run that migration first, then run the updated `seed.sql`.

## Restart the development server
After replacing the project files, stop the running dev server with Ctrl+C and run:
```bash
npm run dev
```
