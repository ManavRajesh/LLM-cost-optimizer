-- Track viral referrals between shared reports (/r/[slug] -> /?ref=<slug> -> next created report)

alter table public.reports
  add column if not exists ref_slug text null
  check (ref_slug is null or (char_length(ref_slug) >= 8 and char_length(ref_slug) <= 32));

create index if not exists idx_reports_ref_slug
  on public.reports (ref_slug)
  where ref_slug is not null;
