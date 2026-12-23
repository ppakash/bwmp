-- Movie Trivia Club: canonical movie catalogue + linked question bank.
-- Apply in Supabase SQL Editor. No browser-facing SELECT policies are created.

create extension if not exists pgcrypto;

create table if not exists public.movies (
  id uuid primary key default gen_random_uuid(),
  source text not null default 'manual',
  source_id text,
  canonical_title text not null,
  release_year integer not null check (release_year between 1888 and 2100),
  original_language text not null,
  industry text not null check (industry in ('Bollywood', 'Hollywood')),
  verification_status text not null default 'pending' check (verification_status in ('pending', 'verified', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (source, source_id),
  unique (canonical_title, release_year, original_language, industry)
);

-- B-tree pattern index supports case-insensitive canonical-title prefix search.
create index if not exists movies_canonical_title_prefix_idx
  on public.movies (lower(canonical_title) text_pattern_ops);
create index if not exists movies_verified_industry_idx
  on public.movies (verification_status, industry, canonical_title);

-- Search only literal title prefixes (case-insensitive); no fuzzy matching.
create or replace function public.search_movies_by_prefix(search_prefix text)
returns table (
  id uuid, canonical_title text, release_year integer,
  original_language text, industry text
)
language sql
stable
security invoker
set search_path = public
as $$
  select m.id, m.canonical_title, m.release_year, m.original_language, m.industry
  from public.movies m
  where m.verification_status = 'verified'
    and lower(m.canonical_title) like lower(search_prefix) || '%'
  order by m.canonical_title asc
  limit 8;
$$;

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  category_type text not null check (category_type in ('industry','genre','decade')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  movie_id uuid not null references public.movies(id) on delete restrict,
  category_id uuid references public.categories(id) on delete set null,
  category_label text not null,
  difficulty text not null check (difficulty in ('Easy','Medium','Hard')),
  badly_worded_plot text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists questions_movie_id_idx on public.questions(movie_id);
create index if not exists questions_active_category_idx on public.questions(is_active, category_label);

alter table public.movies enable row level security;
alter table public.categories enable row level security;
alter table public.questions enable row level security;

-- Deliberately no anon/authenticated policies. Browser clients cannot read
-- the catalogue or question bank directly. Server routes use the secret key.
revoke all on public.movies from anon, authenticated;
revoke all on public.questions from anon, authenticated;
revoke all on public.categories from anon, authenticated;
revoke all on function public.search_movies_by_prefix(text) from public, anon, authenticated;
grant execute on function public.search_movies_by_prefix(text) to service_role;
