-- Initial schema for LLM Cost Optimizer (Meterline)
-- All tables enable Row Level Security with zero public policies;
-- all reads and writes go through Next.js server route handlers using SUPABASE_SERVICE_ROLE_KEY.

create extension if not exists pgcrypto;

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (char_length(slug) >= 8 and char_length(slug) <= 32),
  input jsonb not null,
  result jsonb not null,
  total_monthly_current numeric(14, 6) not null check (total_monthly_current >= 0),
  total_monthly_optimised numeric(14, 6) not null check (total_monthly_optimised >= 0),
  annual_savings numeric(14, 6) not null check (annual_savings >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_reports_created_at
  on public.reports (created_at desc);

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  email text not null,
  company text,
  role text,
  spend_band text,
  created_at timestamptz not null default now()
);

create index if not exists idx_leads_report_id
  on public.leads (report_id);

create index if not exists idx_leads_created_at
  on public.leads (created_at desc);

create table if not exists public.spend_log (
  day date primary key,
  usd numeric(12, 6) not null default 0 check (usd >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.rate_limit (
  key text primary key,
  window_start timestamptz not null default now(),
  count integer not null default 1 check (count >= 0),
  updated_at timestamptz not null default now()
);

-- Enable RLS with no public policies (blocks anon and authenticated roles completely).
alter table public.reports enable row level security;
alter table public.leads enable row level security;
alter table public.spend_log enable row level security;
alter table public.rate_limit enable row level security;
