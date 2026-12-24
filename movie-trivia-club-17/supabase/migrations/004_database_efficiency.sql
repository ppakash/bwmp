-- Safe database/API efficiency improvements. Apply after migration 003.
-- Existing data model and atomic round semantics are preserved.

create or replace function public.complete_trivia_round(
  p_user_id uuid,
  p_category_label text,
  p_answers jsonb,
  p_submission_key uuid
)
returns table (
  round_id bigint,
  score integer,
  total_correct_time_ms bigint,
  average_correct_time_ms numeric
)
language plpgsql
security definer
set search_path = public
as $$
declare
  inserted_round_id bigint;
  calculated_score integer;
  correct_time_total bigint;
  existing_average_time numeric;
begin
  if p_submission_key is null then
    raise exception 'A submission key is required';
  end if;

  -- Serialize retries of the same submission key, without blocking other rounds.
  perform pg_advisory_xact_lock(hashtextextended(p_submission_key::text, 0));

  select r.round_id, r.score, r.total_correct_time_ms, r.average_correct_time_ms
    into inserted_round_id, calculated_score, correct_time_total, existing_average_time
  from public.completed_rounds r
  where r.submission_key = p_submission_key;
  if found then
    return query select inserted_round_id, calculated_score, correct_time_total, existing_average_time;
    return;
  end if;

  if jsonb_typeof(p_answers) is distinct from 'array'
     or jsonb_array_length(p_answers) <> 7 then
    raise exception 'A completed round must contain exactly seven answers';
  end if;

  if (select count(distinct value->>'question_id') from jsonb_array_elements(p_answers)) <> 7 then
    raise exception 'Question IDs must be unique within a round';
  end if;

  -- Validate all seven active questions and calculate the score in one join.
  with submitted as (
    select
      (a.value->>'question_id')::uuid as question_id,
      nullif(a.value->>'selected_movie_id', '')::uuid as selected_movie_id,
      greatest(0, least(coalesce((a.value->>'time_taken_ms')::integer, 0), 20000)) as elapsed_ms
    from jsonb_array_elements(p_answers) as a(value)
  ), evaluated as (
    select s.question_id, s.elapsed_ms,
      (s.selected_movie_id is not null and s.selected_movie_id = q.movie_id) as is_correct
    from submitted s
    join public.questions q on q.id = s.question_id and q.is_active = true
  )
  select (count(*) filter (where is_correct))::integer,
         coalesce(sum(elapsed_ms) filter (where is_correct), 0)::bigint
    into calculated_score, correct_time_total
  from evaluated;

  if (select count(*) from jsonb_array_elements(p_answers) a
      join public.questions q on q.id = (a.value->>'question_id')::uuid and q.is_active = true) <> 7 then
    raise exception 'Question is missing or inactive';
  end if;

  insert into public.completed_rounds (
    submission_key, user_id, game_mode, category_label, score, total_questions,
    total_correct_time_ms, average_correct_time_ms
  ) values (
    p_submission_key, p_user_id, 'solo', nullif(trim(p_category_label), ''), calculated_score, 7,
    correct_time_total,
    case when calculated_score = 0 then null
      else round(correct_time_total::numeric / calculated_score, 2) end
  ) returning completed_rounds.round_id into inserted_round_id;

  -- One set-based upsert for all seven question-stat rows.
  with submitted as (
    select
      (a.value->>'question_id')::uuid as question_id,
      nullif(a.value->>'selected_movie_id', '')::uuid as selected_movie_id
    from jsonb_array_elements(p_answers) as a(value)
  ), increments as (
    select s.question_id,
      count(*)::bigint as total_increment,
      (count(*) filter (where s.selected_movie_id is not null and s.selected_movie_id = q.movie_id))::bigint as correct_increment
    from submitted s
    join public.questions q on q.id = s.question_id and q.is_active = true
    group by s.question_id
  )
  insert into public.question_stats (question_id, total_attempts, correct_attempts, updated_at)
  select question_id, total_increment, correct_increment, now()
  from increments
  on conflict (question_id) do update
    set total_attempts = public.question_stats.total_attempts + excluded.total_attempts,
        correct_attempts = public.question_stats.correct_attempts + excluded.correct_attempts,
        updated_at = excluded.updated_at;

  return query select inserted_round_id, calculated_score, correct_time_total,
    case when calculated_score = 0 then null::numeric
      else round(correct_time_total::numeric / calculated_score, 2) end;
end;
$$;

revoke all on function public.complete_trivia_round(uuid, text, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.complete_trivia_round(uuid, text, jsonb, uuid) to service_role;

-- The public top 100 is served separately and can be shared-cacheable.
-- Authenticated personal rank remains a separate, private request so it can
-- never contaminate the public cache.

-- Compute percentile in one aggregate pass over each registered player's best score.
create or replace function public.get_solo_percentile(p_user_id uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  with best_round as materialized (
    select distinct on (r.user_id) r.user_id, r.score
    from public.completed_rounds r
    where r.user_id is not null and r.game_mode = 'solo'
    order by r.user_id, r.score desc, r.average_correct_time_ms asc nulls last,
      r.completed_at asc, r.round_id asc
  ), mine as (
    select score from best_round where user_id = p_user_id
  ), totals as (
    select count(*)::numeric as player_count,
      count(*) filter (where b.score <= m.score)::numeric as at_or_below
    from best_round b cross join mine m
  )
  select case when player_count = 0 then 100
    else round(100.0 * at_or_below / player_count)::integer end
  from totals;
$$;

revoke all on function public.get_solo_percentile(uuid) from public, anon, authenticated;
grant execute on function public.get_solo_percentile(uuid) to service_role;
