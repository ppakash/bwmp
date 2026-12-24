-- Completed-round history, compact per-question community aggregates, and leaderboard RPCs.
-- Apply after 002_user_profiles_and_login_days.sql.

create table if not exists public.completed_rounds (
  round_id bigint generated always as identity primary key,
  submission_key uuid not null unique,
  user_id uuid references public.users(user_id) on delete set null,
  game_mode text not null default 'solo' check (game_mode in ('solo')),
  category_label text,
  score smallint not null check (score between 0 and 7),
  total_questions smallint not null default 7 check (total_questions = 7),
  total_correct_time_ms bigint not null default 0 check (total_correct_time_ms >= 0),
  average_correct_time_ms numeric(12,2),
  completed_at timestamptz not null default now(),
  check ((score = 0 and average_correct_time_ms is null) or (score > 0 and average_correct_time_ms is not null))
);

create index if not exists completed_rounds_user_best_idx
  on public.completed_rounds (user_id, score desc, average_correct_time_ms asc nulls last, completed_at asc)
  where user_id is not null;
create index if not exists completed_rounds_completed_at_idx
  on public.completed_rounds (completed_at desc);

create table if not exists public.question_stats (
  question_id uuid primary key references public.questions(id) on delete cascade,
  total_attempts bigint not null default 0 check (total_attempts >= 0),
  correct_attempts bigint not null default 0 check (correct_attempts >= 0 and correct_attempts <= total_attempts),
  updated_at timestamptz not null default now()
);

alter table public.completed_rounds enable row level security;
alter table public.question_stats enable row level security;
revoke all on public.completed_rounds from anon, authenticated;
revoke all on public.question_stats from anon, authenticated;
grant select, insert, update on public.completed_rounds to service_role;
grant select, insert, update on public.question_stats to service_role;
grant usage, select on sequence public.completed_rounds_round_id_seq to service_role;

-- The server validates the caller's Supabase session, then invokes this function
-- with the verified user ID (or NULL for a guest). Round creation and all seven
-- aggregate updates commit or roll back together.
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
  answer jsonb;
  answer_question_id uuid;
  selected_movie_id uuid;
  correct_movie_id uuid;
  elapsed_ms integer;
  is_correct boolean;
  calculated_score integer := 0;
  correct_time_total bigint := 0;
  inserted_round_id bigint;
  existing_average_time numeric;
begin
  if p_submission_key is null then
    raise exception 'A submission key is required';
  end if;

  select r.round_id, r.score, r.total_correct_time_ms, r.average_correct_time_ms
    into inserted_round_id, calculated_score, correct_time_total, existing_average_time
  from public.completed_rounds r where r.submission_key = p_submission_key;
  if found then
    return query select inserted_round_id, calculated_score, correct_time_total,
      existing_average_time;
    return;
  end if;

  -- SELECT ... INTO assigns NULL to every target when no row is found.
  -- Restore the zero defaults before calculating a brand-new round.
  calculated_score := coalesce(calculated_score, 0);
  correct_time_total := coalesce(correct_time_total, 0);

  if jsonb_typeof(p_answers) is distinct from 'array' then
    raise exception 'A completed round must contain exactly seven answers';
  end if;
  if jsonb_array_length(p_answers) <> 7 then
    raise exception 'A completed round must contain exactly seven answers';
  end if;

  if (select count(distinct value->>'question_id') from jsonb_array_elements(p_answers)) <> 7 then
    raise exception 'Question IDs must be unique within a round';
  end if;

  for answer in select value from jsonb_array_elements(p_answers) loop
    answer_question_id := (answer->>'question_id')::uuid;
    selected_movie_id := nullif(answer->>'selected_movie_id', '')::uuid;
    elapsed_ms := greatest(0, least(coalesce((answer->>'time_taken_ms')::integer, 0), 20000));

    select q.movie_id into correct_movie_id
    from public.questions q
    where q.id = answer_question_id and q.is_active = true;

    if correct_movie_id is null then
      raise exception 'Question is missing or inactive';
    end if;

    is_correct := selected_movie_id is not null and selected_movie_id = correct_movie_id;
    if is_correct then
      calculated_score := calculated_score + 1;
      correct_time_total := correct_time_total + elapsed_ms;
    end if;
  end loop;

  -- A completed round always has a numeric score, including an all-timeout round.
  calculated_score := coalesce(calculated_score, 0);

  insert into public.completed_rounds (
    submission_key, user_id, game_mode, category_label, score, total_questions,
    total_correct_time_ms, average_correct_time_ms
  ) values (
    p_submission_key, p_user_id, 'solo', nullif(trim(p_category_label), ''), coalesce(calculated_score, 0), 7,
    coalesce(correct_time_total, 0),
    case when calculated_score = 0 then null else round(coalesce(correct_time_total, 0)::numeric / calculated_score, 2) end
  ) returning completed_rounds.round_id into inserted_round_id;

  for answer in select value from jsonb_array_elements(p_answers) loop
    answer_question_id := (answer->>'question_id')::uuid;
    selected_movie_id := nullif(answer->>'selected_movie_id', '')::uuid;
    select q.movie_id into correct_movie_id from public.questions q where q.id = answer_question_id;
    is_correct := selected_movie_id is not null and selected_movie_id = correct_movie_id;

    insert into public.question_stats (question_id, total_attempts, correct_attempts, updated_at)
    values (answer_question_id, 1, case when is_correct then 1 else 0 end, now())
    on conflict (question_id) do update
      set total_attempts = public.question_stats.total_attempts + 1,
          correct_attempts = public.question_stats.correct_attempts + excluded.correct_attempts,
          updated_at = now();
  end loop;

  return query select inserted_round_id, calculated_score, coalesce(correct_time_total, 0),
    case when calculated_score = 0 then null::numeric else round(coalesce(correct_time_total, 0)::numeric / calculated_score, 2) end;
end;
$$;

revoke all on function public.complete_trivia_round(uuid, text, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.complete_trivia_round(uuid, text, jsonb, uuid) to service_role;

-- One best completed round per registered user. Dense rank preserves ties.
create or replace function public.get_solo_leaderboard(p_limit integer default 100)
returns table (
  rank bigint,
  user_id uuid,
  username text,
  score integer,
  average_correct_time_ms numeric,
  round_id bigint
)
language sql
stable
security definer
set search_path = public
as $$
  with best_round as (
    select distinct on (r.user_id)
      r.user_id, r.score, r.average_correct_time_ms, r.round_id, r.completed_at
    from public.completed_rounds r
    where r.user_id is not null and r.game_mode = 'solo'
    order by r.user_id, r.score desc, r.average_correct_time_ms asc nulls last, r.completed_at asc, r.round_id asc
  ), ranked as (
    select dense_rank() over (order by b.score desc, b.average_correct_time_ms asc nulls last) as player_rank,
      b.user_id, u.username, b.score, b.average_correct_time_ms, b.round_id
    from best_round b join public.users u on u.user_id = b.user_id
  )
  select player_rank, user_id, username, score, average_correct_time_ms, round_id
  from ranked
  order by player_rank, username
  limit greatest(1, least(coalesce(p_limit, 100), 500));
$$;

create or replace function public.get_solo_user_rank(p_user_id uuid)
returns table (
  rank bigint,
  score integer,
  average_correct_time_ms numeric,
  round_id bigint
)
language sql
stable
security definer
set search_path = public
as $$
  with best_round as (
    select distinct on (r.user_id) r.user_id, r.score, r.average_correct_time_ms, r.round_id, r.completed_at
    from public.completed_rounds r
    where r.user_id is not null and r.game_mode = 'solo'
    order by r.user_id, r.score desc, r.average_correct_time_ms asc nulls last, r.completed_at asc, r.round_id asc
  ), ranked as (
    select dense_rank() over (order by b.score desc, b.average_correct_time_ms asc nulls last) as player_rank,
      b.user_id, b.score, b.average_correct_time_ms, b.round_id
    from best_round b
  )
  select player_rank, score, average_correct_time_ms, round_id
  from ranked where user_id = p_user_id;
$$;

revoke all on function public.get_solo_leaderboard(integer) from public, anon, authenticated;
revoke all on function public.get_solo_user_rank(uuid) from public, anon, authenticated;
grant execute on function public.get_solo_leaderboard(integer) to service_role;
grant execute on function public.get_solo_user_rank(uuid) to service_role;


-- Percentile is based on each registered player's best score only. Speed does
-- not affect percentile; it is used solely to order tied scores on the board.
create or replace function public.get_solo_percentile(p_user_id uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  with best_round as (
    select distinct on (r.user_id) r.user_id, r.score
    from public.completed_rounds r
    where r.user_id is not null and r.game_mode = 'solo'
    order by r.user_id, r.score desc, r.average_correct_time_ms asc nulls last, r.completed_at asc, r.round_id asc
  ), mine as (
    select score from best_round where user_id = p_user_id
  )
  select case when (select count(*) from best_round) = 0 then 100
    else round(100.0 * (select count(*) from best_round b where b.score <= (select score from mine)) / (select count(*) from best_round))::integer
  end;
$$;
revoke all on function public.get_solo_percentile(uuid) from public, anon, authenticated;
grant execute on function public.get_solo_percentile(uuid) to service_role;
