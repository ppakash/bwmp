-- Draft content schema for the Movie Trivia Club solo MVP.
-- Do not apply until the Supabase project is created and the server-side
-- question-delivery / answer-validation approach has been implemented.
-- This intentionally excludes auth profiles, battle tables and leaderboards.

create extension if not exists pgcrypto;

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  category_type text not null check (category_type in ('industry','genre','decade')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.movies (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  release_year integer,
  industry text not null check (industry in ('Bollywood','Hollywood')),
  genres text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  movie_id uuid not null references public.movies(id) on delete cascade,
  category text not null,
  difficulty text not null check (difficulty in ('Easy','Medium','Hard')),
  badly_worded_plot text not null,
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) = 4),
  correct_option_index smallint not null check (correct_option_index between 0 and 3),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.categories enable row level security;
alter table public.movies enable row level security;
alter table public.questions enable row level security;

-- No public SELECT policy is created for questions because the correct answer
-- must not be exposed to an untrusted browser client. Read questions and
-- validate answers through a server-side route in a later integration step.
