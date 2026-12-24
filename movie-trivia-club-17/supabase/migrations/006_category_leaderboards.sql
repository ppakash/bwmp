-- Category-specific Solo boards. All Movies is an independent category, not a pooled board.
create or replace function public.get_solo_category_leaderboard(p_category_label text,p_limit integer default 100)
returns table(rank bigint,user_id uuid,username text,score integer,average_correct_time_ms numeric,round_id bigint)
language sql stable security definer set search_path=public as $$
 with best_round as (
  select distinct on(r.user_id) r.user_id,r.score,r.average_correct_time_ms,r.round_id,r.completed_at
  from public.completed_rounds r where r.user_id is not null and r.game_mode='solo' and r.category_label=p_category_label
  order by r.user_id,r.score desc,r.average_correct_time_ms asc nulls last,r.completed_at asc,r.round_id asc
 ), ranked as (
  select dense_rank() over(order by b.score desc,b.average_correct_time_ms asc nulls last) player_rank,b.user_id,u.username,b.score,b.average_correct_time_ms,b.round_id
  from best_round b join public.users u on u.user_id=b.user_id
 ) select player_rank,user_id,username,score,average_correct_time_ms,round_id from ranked order by player_rank,username limit greatest(1,least(coalesce(p_limit,100),500));
$$;
revoke all on function public.get_solo_category_leaderboard(text,integer) from public,anon,authenticated;
grant execute on function public.get_solo_category_leaderboard(text,integer) to service_role;
create or replace function public.get_solo_category_user_rank(p_user_id uuid,p_category_label text)
returns table(rank bigint,score integer,average_correct_time_ms numeric,round_id bigint)
language sql stable security definer set search_path=public as $$
 with best_round as (
  select distinct on(r.user_id) r.user_id,r.score,r.average_correct_time_ms,r.round_id,r.completed_at from public.completed_rounds r
  where r.user_id is not null and r.game_mode='solo' and r.category_label=p_category_label
  order by r.user_id,r.score desc,r.average_correct_time_ms asc nulls last,r.completed_at asc,r.round_id asc
 ), ranked as (select dense_rank() over(order by b.score desc,b.average_correct_time_ms asc nulls last) player_rank,b.user_id,b.score,b.average_correct_time_ms,b.round_id from best_round b)
 select player_rank,score,average_correct_time_ms,round_id from ranked where user_id=p_user_id;
$$;
revoke all on function public.get_solo_category_user_rank(uuid,text) from public,anon,authenticated;
grant execute on function public.get_solo_category_user_rank(uuid,text) to service_role;

-- Keep the shared completed_rounds source extensible for future game modes.
alter table public.completed_rounds drop constraint if exists completed_rounds_game_mode_check;
alter table public.completed_rounds add constraint completed_rounds_game_mode_check
  check (game_mode in ('solo','fan_battles','picture_this'));

create or replace function public.get_game_category_leaderboard(p_game_mode text,p_category_label text,p_limit integer default 100)
returns table(rank bigint,user_id uuid,username text,score integer,average_correct_time_ms numeric,round_id bigint)
language sql stable security definer set search_path=public as $$
 with best_round as (
  select distinct on(r.user_id) r.user_id,r.score,r.average_correct_time_ms,r.round_id,r.completed_at
  from public.completed_rounds r where r.user_id is not null and r.game_mode=p_game_mode and r.category_label=p_category_label
  order by r.user_id,r.score desc,r.average_correct_time_ms asc nulls last,r.completed_at asc,r.round_id asc
 ), ranked as (
  select dense_rank() over(order by b.score desc,b.average_correct_time_ms asc nulls last) player_rank,b.user_id,u.username,b.score,b.average_correct_time_ms,b.round_id
  from best_round b join public.users u on u.user_id=b.user_id
 ) select player_rank,user_id,username,score,average_correct_time_ms,round_id from ranked order by player_rank,username limit greatest(1,least(coalesce(p_limit,100),500));
$$;
create or replace function public.get_game_category_user_rank(p_user_id uuid,p_game_mode text,p_category_label text)
returns table(rank bigint,score integer,average_correct_time_ms numeric,round_id bigint)
language sql stable security definer set search_path=public as $$
 with best_round as (
  select distinct on(r.user_id) r.user_id,r.score,r.average_correct_time_ms,r.round_id,r.completed_at from public.completed_rounds r
  where r.user_id is not null and r.game_mode=p_game_mode and r.category_label=p_category_label
  order by r.user_id,r.score desc,r.average_correct_time_ms asc nulls last,r.completed_at asc,r.round_id asc
 ), ranked as (select dense_rank() over(order by b.score desc,b.average_correct_time_ms asc nulls last) player_rank,b.user_id,b.score,b.average_correct_time_ms,b.round_id from best_round b)
 select player_rank,score,average_correct_time_ms,round_id from ranked where user_id=p_user_id;
$$;
revoke all on function public.get_game_category_leaderboard(text,text,integer) from public,anon,authenticated;
revoke all on function public.get_game_category_user_rank(uuid,text,text) from public,anon,authenticated;
grant execute on function public.get_game_category_leaderboard(text,text,integer) to service_role;
grant execute on function public.get_game_category_user_rank(uuid,text,text) to service_role;
create index if not exists completed_rounds_game_category_best_idx
 on public.completed_rounds(game_mode,category_label,user_id,score desc,average_correct_time_ms asc nulls last,completed_at asc)
 where user_id is not null;
