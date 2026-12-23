# Supabase question-bank update

This update keeps the existing 40 movie records and adds five distinct question variants for each movie (200 active questions total).

## Apply the update

1. Keep your existing `.env.local` file. Do not replace it or share the secret key.
2. In Supabase SQL Editor, run `supabase/questions_seed_200.sql`.
   - It is safe to run again: existing movie/plot pairs are skipped.
   - It does not recreate tables or change the existing migration.
3. Replace the corresponding project files with the files in this update:
   - `app/api/questions/route.ts` (new)
   - `app/page.tsx`
   - `data/questions.ts`
4. Restart Next.js with `npm run dev`.

## What changes in the app

- Active questions are fetched from Supabase via a server-side route.
- The game no longer uses the local ten-question array as its live question source.
- A round still has ten questions and 15 seconds per question.
- A round will not repeat the same movie.
- Each movie has five question variants in the database, and one variant is randomly selected when that movie is selected for a round.
- Category counts show distinct movies, not the number of question variants.

## Verify

Run this in Supabase SQL Editor:

```sql
select
  count(*) as active_questions,
  count(distinct movie_id) as movies_with_questions
from public.questions
where is_active = true;
```

Expected: 200 active questions and 40 movies with questions.

To check each movie has exactly five active questions:

```sql
select m.canonical_title, count(q.id) as active_question_count
from public.movies m
left join public.questions q
  on q.movie_id = m.id and q.is_active = true
group by m.id, m.canonical_title
having count(q.id) <> 5;
```

Expected: zero rows.

## Notes

- The existing movie search and answer validation remain unchanged.
- The Supabase secret key remains server-side in `.env.local`.
- The local `data/questions.ts` still defines the shared TypeScript type and category list; its old illustrative array is no longer used by the live game.
- The 200 descriptions are a curated first-pass question bank. Review and refine wording before a public launch.
