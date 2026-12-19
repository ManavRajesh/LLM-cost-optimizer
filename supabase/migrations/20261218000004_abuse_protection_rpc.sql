-- Atomic Postgres RPCs for serverless per-IP rate limiting and hard daily LLM spend cap.

create or replace function public.check_and_increment_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns table (
  allowed boolean,
  current_count integer,
  retry_after_seconds integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_row public.rate_limit%rowtype;
  v_elapsed integer;
begin
  insert into public.rate_limit as rl (key, window_start, count, updated_at)
  values (p_key, v_now, 1, v_now)
  on conflict (key) do update
    set
      window_start = case
        when rl.window_start + make_interval(secs => p_window_seconds) <= v_now then v_now
        else rl.window_start
      end,
      count = case
        when rl.window_start + make_interval(secs => p_window_seconds) <= v_now then 1
        else rl.count + 1
      end,
      updated_at = v_now
  returning * into v_row;

  v_elapsed := greatest(0, floor(extract(epoch from (v_now - v_row.window_start)))::integer);
  allowed := v_row.count <= p_limit;
  current_count := v_row.count;
  retry_after_seconds := case
    when allowed then 0
    else greatest(1, p_window_seconds - v_elapsed)
  end;

  return next;
end;
$$;

create or replace function public.reserve_daily_spend(
  p_day date,
  p_reserve_usd numeric,
  p_cap_usd numeric
)
returns table (
  allowed boolean,
  total_usd numeric
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total numeric(12, 6);
begin
  insert into public.spend_log (day, usd, updated_at)
  values (p_day, 0, now())
  on conflict (day) do nothing;

  -- Single atomic conditional update prevents concurrent races from exceeding p_cap_usd.
  update public.spend_log as sl
  set
    usd = sl.usd + p_reserve_usd,
    updated_at = now()
  where sl.day = p_day
    and sl.usd + p_reserve_usd <= p_cap_usd
  returning sl.usd into v_total;

  if found then
    allowed := true;
    total_usd := v_total;
    return next;
    return;
  end if;

  select sl.usd into v_total
  from public.spend_log as sl
  where sl.day = p_day;

  allowed := false;
  total_usd := coalesce(v_total, 0);
  return next;
end;
$$;

create or replace function public.reconcile_daily_spend(
  p_day date,
  p_reserved_usd numeric,
  p_actual_usd numeric
)
returns numeric
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total numeric(12, 6);
begin
  update public.spend_log as sl
  set
    usd = greatest(0, sl.usd - p_reserved_usd + p_actual_usd),
    updated_at = now()
  where sl.day = p_day
  returning sl.usd into v_total;

  return coalesce(v_total, 0);
end;
$$;

revoke all on function public.check_and_increment_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_and_increment_rate_limit(text, integer, integer) to service_role;

revoke all on function public.reserve_daily_spend(date, numeric, numeric) from public, anon, authenticated;
grant execute on function public.reserve_daily_spend(date, numeric, numeric) to service_role;

revoke all on function public.reconcile_daily_spend(date, numeric, numeric) from public, anon, authenticated;
grant execute on function public.reconcile_daily_spend(date, numeric, numeric) to service_role;
