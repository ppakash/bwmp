-- Google-authenticated member profiles and distinct login-day tracking.
-- Run this after 001_movie_trivia.sql in the Supabase SQL Editor.

create table if not exists public.users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  distinct_login_days integer not null default 0 check (distinct_login_days >= 0),
  latest_login_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists users_username_ci_unique
  on public.users (lower(username));

alter table public.users enable row level security;
revoke all on public.users from anon;
grant select, insert on public.users to authenticated;

drop policy if exists "Users can read their own profile" on public.users;
create policy "Users can read their own profile"
  on public.users for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can create their own profile" on public.users;
create policy "Users can create their own profile"
  on public.users for insert to authenticated
  with check (auth.uid() = user_id);

create or replace function public.record_login_day()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  today_india date := (now() at time zone 'Asia/Kolkata')::date;
begin
  update public.users
  set distinct_login_days = case
        when latest_login_date is null then 1
        when latest_login_date < today_india then distinct_login_days + 1
        else distinct_login_days
      end,
      latest_login_date = greatest(coalesce(latest_login_date, today_india), today_india),
      updated_at = now()
  where user_id = auth.uid();
end;
$$;

revoke all on function public.record_login_day() from public, anon;
grant execute on function public.record_login_day() to authenticated;
