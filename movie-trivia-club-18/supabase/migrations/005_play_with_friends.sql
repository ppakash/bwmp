-- Play with Friends: room-scoped synchronized start, independent play and retained results.
create table if not exists public.game_rooms (
 id uuid primary key default gen_random_uuid(),
 category_key text not null check(category_key in ('All Movies','Bollywood','Hollywood')),
 question_count smallint not null check(question_count in (3,5,7)),
 question_1_id uuid not null references public.questions(id), question_2_id uuid not null references public.questions(id), question_3_id uuid not null references public.questions(id),
 question_4_id uuid references public.questions(id), question_5_id uuid references public.questions(id), question_6_id uuid references public.questions(id), question_7_id uuid references public.questions(id),
 status text not null default 'waiting' check(status in ('waiting','in_progress','completed','cancelled','expired')),
 invite_token_hash text not null unique, room_code_hash text not null,
 created_at timestamptz not null default now(), started_at timestamptz, game_deadline_at timestamptz, completed_at timestamptz, results_expires_at timestamptz, cancelled_at timestamptz, results_snapshot jsonb,
 check((question_count=3 and question_4_id is null and question_5_id is null and question_6_id is null and question_7_id is null) or (question_count=5 and question_4_id is not null and question_5_id is not null and question_6_id is null and question_7_id is null) or (question_count=7 and question_4_id is not null and question_5_id is not null and question_6_id is not null and question_7_id is not null)),
 check(array_length(array_remove(array[question_1_id,question_2_id,question_3_id,question_4_id,question_5_id,question_6_id,question_7_id],null),1)=question_count),
 check(question_1_id<>question_2_id and question_1_id<>question_3_id and question_2_id<>question_3_id and (question_4_id is null or question_4_id not in (question_1_id,question_2_id,question_3_id)) and (question_5_id is null or question_5_id not in (question_1_id,question_2_id,question_3_id,question_4_id)) and (question_6_id is null or question_6_id not in (question_1_id,question_2_id,question_3_id,question_4_id,question_5_id)) and (question_7_id is null or question_7_id not in (question_1_id,question_2_id,question_3_id,question_4_id,question_5_id,question_6_id)))
);
alter table public.game_rooms add column if not exists results_snapshot jsonb;

create table if not exists public.game_room_participants (
 id uuid primary key default gen_random_uuid(), room_id uuid not null references public.game_rooms(id) on delete cascade,
 user_id uuid references public.users(user_id) on delete set null, identity_type text not null check(identity_type in ('registered','guest')),
 username text not null check(length(trim(username)) between 1 and 24), is_host boolean not null default false, is_ready boolean not null default false,
 guest_session_token_hash text, joined_at timestamptz not null default now(), last_seen_at timestamptz not null default now(),
 current_question_index smallint not null default 1 check(current_question_index between 1 and 8), question_started_at timestamptz, completed_at timestamptz,
 check((identity_type='registered' and user_id is not null and guest_session_token_hash is null) or (identity_type='guest' and user_id is null and guest_session_token_hash is not null))
);
create unique index if not exists game_room_one_host_idx on public.game_room_participants(room_id) where is_host;
create unique index if not exists game_room_user_once_idx on public.game_room_participants(room_id,user_id) where user_id is not null;
create index if not exists game_room_participants_room_idx on public.game_room_participants(room_id,joined_at);
create table if not exists public.game_room_answers (
 id uuid primary key default gen_random_uuid(), participant_id uuid not null references public.game_room_participants(id) on delete cascade,
 question_id uuid not null references public.questions(id), question_order smallint not null check(question_order between 1 and 7),
 selected_movie_id uuid references public.movies(id), is_correct boolean not null default false, time_taken_ms integer check(time_taken_ms is null or time_taken_ms between 0 and 20000),
 answer_status text not null check(answer_status in ('answered','unanswered')), recorded_at timestamptz not null default now(),
 unique(participant_id,question_id), unique(participant_id,question_order),
 check((answer_status='unanswered' and selected_movie_id is null and not is_correct) or answer_status='answered')
);
create index if not exists game_room_answers_participant_idx on public.game_room_answers(participant_id,question_order);
alter table public.game_rooms enable row level security; alter table public.game_room_participants enable row level security; alter table public.game_room_answers enable row level security;
revoke all on public.game_rooms,public.game_room_participants,public.game_room_answers from anon,authenticated;
grant select,insert,update,delete on public.game_rooms,public.game_room_participants,public.game_room_answers to service_role;

-- Atomic room + host + immutable question assignment.
create or replace function public.create_friends_room(p_category_key text,p_question_count smallint,p_username text,p_user_id uuid,p_invite_token_hash text,p_room_code_hash text,p_guest_token_hash text)
returns table(room_id uuid,participant_id uuid,question_ids uuid[]) language plpgsql security definer set search_path=public as $$
declare picked uuid[]; rid uuid; pid uuid;
begin
 if p_category_key not in ('All Movies','Bollywood','Hollywood') or p_question_count not in (3,5,7) then raise exception 'Invalid room settings'; end if;
 if length(trim(coalesce(p_username,''))) not between 1 and 24 then raise exception 'Invalid host display name'; end if;
 if p_invite_token_hash is null or p_room_code_hash is null then raise exception 'Room credentials are required'; end if;
 if (p_user_id is null and p_guest_token_hash is null) or (p_user_id is not null and p_guest_token_hash is not null) then raise exception 'Invalid host identity'; end if;
 select array_agg(s.id order by s.rn) into picked from (select x.id,row_number() over(order by x.random_key) rn from (select q.id,random() as random_key from public.questions q join public.movies m on m.id=q.movie_id where q.is_active and m.verification_status='verified' and (p_category_key='All Movies' or m.industry=p_category_key) order by random() limit p_question_count) x) s;
 if coalesce(array_length(picked,1),0)<>p_question_count then raise exception 'Not enough eligible questions'; end if;
 insert into public.game_rooms(category_key,question_count,question_1_id,question_2_id,question_3_id,question_4_id,question_5_id,question_6_id,question_7_id,invite_token_hash,room_code_hash)
 values(p_category_key,p_question_count,picked[1],picked[2],picked[3],picked[4],picked[5],picked[6],picked[7],p_invite_token_hash,p_room_code_hash) returning id into rid;
 insert into public.game_room_participants(room_id,user_id,identity_type,username,is_host,is_ready,guest_session_token_hash)
 values(rid,p_user_id,case when p_user_id is null then 'guest' else 'registered' end,trim(p_username),true,true,p_guest_token_hash) returning id into pid;
 return query select rid,pid,picked;
end; $$;

create or replace function public.start_friends_room(p_room_id uuid) returns timestamptz language plpgsql security definer set search_path=public as $$
declare started timestamptz:=now();
begin
 update public.game_rooms r set status='in_progress',started_at=started,game_deadline_at=started+make_interval(secs=>r.question_count*22.5+10)
 where r.id=p_room_id and r.status='waiting' and exists(select 1 from public.game_room_participants p where p.room_id=r.id and p.is_host and p.is_ready)
 and not exists(select 1 from public.game_room_participants p where p.room_id=r.id and not p.is_ready);
 if not found then raise exception 'Every joined participant must be ready before starting'; end if;
 update public.game_room_participants set question_started_at=started+interval '3 seconds' where room_id=p_room_id;
 return started;
end; $$;

create or replace function public.submit_friends_answer(p_participant_id uuid,p_question_order smallint,p_selected_movie_id uuid,p_time_taken_ms integer,p_unanswered boolean default false)
returns table(is_correct boolean,recorded boolean,correct_movie_title text) language plpgsql security definer set search_path=public as $$
declare room public.game_rooms%rowtype; participant public.game_room_participants%rowtype; qid uuid; correct_id uuid; correct_title text; was_correct boolean; elapsed_ms integer;
begin
 select * into participant from public.game_room_participants where id=p_participant_id;
 if not found then raise exception 'Participant not found'; end if;
 select * into room from public.game_rooms where id=participant.room_id for update;
 select * into participant from public.game_room_participants where id=p_participant_id for update;
 if room.status<>'in_progress' then raise exception 'Room is not in progress'; end if;
 if p_question_order is null or p_question_order<1 or p_question_order>room.question_count then raise exception 'Invalid question order'; end if;
 qid:=case p_question_order when 1 then room.question_1_id when 2 then room.question_2_id when 3 then room.question_3_id when 4 then room.question_4_id when 5 then room.question_5_id when 6 then room.question_6_id when 7 then room.question_7_id end;
 select a.is_correct into was_correct from public.game_room_answers a where a.participant_id=p_participant_id and a.question_id=qid;
 if found then
   select m.canonical_title into correct_title from public.questions q join public.movies m on m.id=q.movie_id where q.id=qid;
   return query select was_correct,true,correct_title; return;
 end if;
 if now()>room.game_deadline_at then raise exception 'Room deadline has passed'; end if;
 if p_question_order<>participant.current_question_index then raise exception 'Question is not current'; end if;
 if participant.question_started_at is null or now()<participant.question_started_at then raise exception 'Question has not started yet'; end if;
 elapsed_ms:=greatest(0,least(20000,(extract(epoch from (now()-participant.question_started_at))*1000)::integer));
 if p_unanswered then
   if now()<participant.question_started_at+interval '20 seconds' and now()<room.game_deadline_at then raise exception 'Question time has not expired'; end if;
 else
   if p_selected_movie_id is null then raise exception 'Choose a movie before submitting'; end if;
   if now()>participant.question_started_at+interval '20 seconds' then raise exception 'Question deadline has passed'; end if;
 end if;
 select q.movie_id,m.canonical_title into correct_id,correct_title from public.questions q join public.movies m on m.id=q.movie_id where q.id=qid and q.is_active;
 if correct_id is null then raise exception 'Question unavailable'; end if;
 was_correct:=not p_unanswered and p_selected_movie_id=correct_id;
 insert into public.game_room_answers(participant_id,question_id,question_order,selected_movie_id,is_correct,time_taken_ms,answer_status)
 values(p_participant_id,qid,p_question_order,case when p_unanswered then null else p_selected_movie_id end,was_correct,case when p_unanswered then null else elapsed_ms end,case when p_unanswered then 'unanswered' else 'answered' end);
 update public.game_room_participants set current_question_index=p_question_order+1,question_started_at=case when p_question_order<room.question_count then now()+interval '2.5 seconds' else null end,completed_at=case when p_question_order=room.question_count then now() else null end,last_seen_at=now() where id=p_participant_id;
 return query select was_correct,true,correct_title;
end; $$;
revoke all on function public.create_friends_room(text,smallint,text,uuid,text,text,text) from public,anon,authenticated;
revoke all on function public.start_friends_room(uuid) from public,anon,authenticated;
revoke all on function public.submit_friends_answer(uuid,smallint,uuid,integer,boolean) from public,anon,authenticated;
grant execute on function public.create_friends_room(text,smallint,text,uuid,text,text,text) to service_role;
grant execute on function public.start_friends_room(uuid) to service_role;
grant execute on function public.submit_friends_answer(uuid,smallint,uuid,integer,boolean) to service_role;

-- Resolve timed-out questions in one operation and retain a shared results window.
create or replace function public.finalize_friends_room(p_room_id uuid)
returns void language plpgsql security definer set search_path=public as $$
declare r public.game_rooms%rowtype; p public.game_room_participants%rowtype; qids uuid[]; n integer; idx integer; qstart timestamptz; deadline_hit boolean;
begin
 select * into r from public.game_rooms where id=p_room_id for update;
 if not found or r.status<>'in_progress' then return; end if;
 qids:=array[r.question_1_id,r.question_2_id,r.question_3_id,r.question_4_id,r.question_5_id,r.question_6_id,r.question_7_id];
 deadline_hit:=now()>=r.game_deadline_at;
 for p in select * from public.game_room_participants where room_id=p_room_id and current_question_index<=r.question_count for update loop
   idx:=p.current_question_index; qstart:=p.question_started_at;
   while idx<=r.question_count and (deadline_hit or (qstart is not null and now()>=qstart+interval '20 seconds')) loop
     insert into public.game_room_answers(participant_id,question_id,question_order,selected_movie_id,is_correct,time_taken_ms,answer_status)
     values(p.id,qids[idx],idx,null,false,null,'unanswered') on conflict(participant_id,question_id) do nothing;
     idx:=idx+1;
     if not deadline_hit then qstart:=qstart+interval '22.5 seconds'; end if;
   end loop;
   update public.game_room_participants set current_question_index=idx,question_started_at=case when idx<=r.question_count then qstart else null end,
     completed_at=case when idx>r.question_count then coalesce(completed_at,now()) else completed_at end where id=p.id;
 end loop;
 if not exists(select 1 from public.game_room_participants where room_id=p_room_id and current_question_index<=r.question_count) or deadline_hit then
   update public.game_rooms set status='completed',completed_at=coalesce(completed_at,now()),results_expires_at=coalesce(results_expires_at,now()+interval '4 minutes') where id=p_room_id;
   update public.game_rooms set results_snapshot=(select coalesce(jsonb_agg(to_jsonb(x) order by x.rank,x.username),'[]'::jsonb) from public.get_friends_room_results(p_room_id) x) where id=p_room_id;
 end if;
end; $$;
revoke all on function public.finalize_friends_room(uuid) from public,anon,authenticated;
grant execute on function public.finalize_friends_room(uuid) to service_role;

create or replace function public.expire_friends_room(p_room_id uuid)
returns void language plpgsql security definer set search_path=public as $$
begin
 update public.game_rooms set status='expired' where id=p_room_id and status='completed' and results_expires_at<=now();
end; $$;
revoke all on function public.expire_friends_room(uuid) from public,anon,authenticated;
grant execute on function public.expire_friends_room(uuid) to service_role;

-- Lazy recovery: on a reconnect/state request, fill elapsed question slots without background polling.
create or replace function public.sync_friends_participant(p_participant_id uuid)
returns void language plpgsql security definer set search_path=public as $$
declare p public.game_room_participants%rowtype; r public.game_rooms%rowtype; qids uuid[]; idx integer; qstart timestamptz;
begin
 select * into p from public.game_room_participants where id=p_participant_id;
 if not found then return; end if;
 select * into r from public.game_rooms where id=p.room_id for update;
 select * into p from public.game_room_participants where id=p_participant_id for update;
 if r.status<>'in_progress' then return; end if;
 qids:=array[r.question_1_id,r.question_2_id,r.question_3_id,r.question_4_id,r.question_5_id,r.question_6_id,r.question_7_id];
 idx:=p.current_question_index; qstart:=p.question_started_at;
 while idx<=r.question_count and (now()>=r.game_deadline_at or (qstart is not null and now()>=qstart+interval '20 seconds')) loop
   insert into public.game_room_answers(participant_id,question_id,question_order,selected_movie_id,is_correct,time_taken_ms,answer_status)
   values(p.id,qids[idx],idx,null,false,null,'unanswered') on conflict(participant_id,question_id) do nothing;
   idx:=idx+1;
   if now()<r.game_deadline_at and qstart is not null then qstart:=qstart+interval '22.5 seconds'; end if;
 end loop;
 update public.game_room_participants set current_question_index=idx,question_started_at=case when idx<=r.question_count then qstart else null end,
 completed_at=case when idx>r.question_count then coalesce(completed_at,now()) else completed_at end,last_seen_at=now() where id=p.id;
end; $$;
revoke all on function public.sync_friends_participant(uuid) from public,anon,authenticated;
grant execute on function public.sync_friends_participant(uuid) to service_role;

-- One aggregated results query for the entire room.
create or replace function public.get_friends_room_results(p_room_id uuid)
returns table(rank bigint,participant_id uuid,username text,score integer,average_correct_time_ms numeric)
language sql stable security definer set search_path=public as $$
 with totals as (
  select p.id,p.username,coalesce(count(a.id) filter(where a.is_correct),0)::integer as player_score,
    avg(a.time_taken_ms) filter(where a.is_correct)::numeric as avg_time,p.joined_at
  from public.game_room_participants p left join public.game_room_answers a on a.participant_id=p.id
  where p.room_id=p_room_id group by p.id,p.username,p.joined_at
 ), ranked as (
  select dense_rank() over(order by player_score desc,avg_time asc nulls last) as player_rank,* from totals
 ) select player_rank,id,username,player_score,avg_time from ranked order by player_rank,joined_at;
$$;
revoke all on function public.get_friends_room_results(uuid) from public,anon,authenticated;
grant execute on function public.get_friends_room_results(uuid) to service_role;

create index if not exists game_rooms_status_deadline_idx on public.game_rooms(status,game_deadline_at);


-- Atomic invitation validation and join. Room capacity is eight including the host.
create or replace function public.join_friends_room(p_invite_token_hash text,p_room_code_hash text,p_username text,p_user_id uuid,p_guest_token_hash text)
returns table(participant_id uuid,room_id uuid,username text,is_host boolean,is_ready boolean)
language plpgsql security definer set search_path=public as $$
declare r public.game_rooms%rowtype; pid uuid; chosen_name text;
begin
 select * into r from public.game_rooms where invite_token_hash=p_invite_token_hash and room_code_hash=p_room_code_hash for update;
 if not found or r.status<>'waiting' then raise exception 'Invitation invalid or room closed'; end if;
 if (select count(*) from public.game_room_participants where game_room_participants.room_id=r.id)>=8 then raise exception 'This room is full'; end if;
 if p_user_id is not null then
   select nullif(trim(u.username),'') into chosen_name from public.users u where u.user_id=p_user_id;
   if chosen_name is null then raise exception 'Registered profile or username not found'; end if;
 else
   chosen_name:=trim(p_username);
   if p_guest_token_hash is null then raise exception 'Guest session credential required'; end if;
 end if;
 if length(chosen_name) not between 1 and 24 then raise exception 'Invalid display name'; end if;
 insert into public.game_room_participants(room_id,user_id,identity_type,username,guest_session_token_hash)
 values(r.id,p_user_id,case when p_user_id is null then 'guest' else 'registered' end,chosen_name,p_guest_token_hash) returning id into pid;
 return query select pid,r.id,chosen_name,false,false;
end; $$;
revoke all on function public.join_friends_room(text,text,text,uuid,text) from public,anon,authenticated;
grant execute on function public.join_friends_room(text,text,text,uuid,text) to service_role;


-- Database-clock host disconnect handling during the waiting phase.
create or replace function public.cancel_stale_friends_host(p_room_id uuid)
returns boolean language plpgsql security definer set search_path=public as $$
declare changed integer;
begin
 update public.game_rooms r set status='cancelled',cancelled_at=now()
 where r.id=p_room_id and r.status='waiting'
 and exists(select 1 from public.game_room_participants p where p.room_id=r.id and p.is_host and p.last_seen_at<=now()-interval '60 seconds');
 get diagnostics changed = row_count;
 return changed=1;
end; $$;
revoke all on function public.cancel_stale_friends_host(uuid) from public,anon,authenticated;
grant execute on function public.cancel_stale_friends_host(uuid) to service_role;
