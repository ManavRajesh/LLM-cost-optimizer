-- Enforce idempotency per (report_id, email) for lead submissions

alter table public.leads
  add constraint leads_report_id_email_key unique (report_id, email);
