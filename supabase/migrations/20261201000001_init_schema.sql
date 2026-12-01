-- BUSLY Phase 3: Initial Schema, RLS, and Security-Definer Ingestion Functions
-- No routes / route_stops tables in MVP (D-18).

create extension if not exists pgcrypto;

-- Catalogue
create table public.destinations (
  id smallserial primary key,
  slug text unique not null,
  name text not null
);

create table public.stops (
  id serial primary key,
  slug text unique not null,
  name text not null,
  lat numeric,
  lng numeric,
  active boolean not null default true,
  sort_order int not null default 0
);

create table public.buses (
  id uuid primary key default gen_random_uuid(),
  canonical_name text unique not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.bus_aliases (
  id uuid primary key default gen_random_uuid(),
  bus_id uuid not null references public.buses(id) on delete cascade,
  alias_normalized text unique not null
);

-- Identity (soft, HMAC-hashed)
create table public.installations (
  id_hash text primary key,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

-- Observations (append-only)
create table public.observation_groups (
  id uuid primary key default gen_random_uuid(),
  bus_id uuid references public.buses(id),
  destination_id smallint not null references public.destinations(id),
  stop_id int references public.stops(id),
  event_at timestamptz not null,
  window_start timestamptz not null,
  window_end timestamptz not null,
  corroboration_count int not null default 1,
  status text not null default 'open'
);

create table public.observations (
  id uuid primary key default gen_random_uuid(),
  client_uuid uuid unique not null,
  kind text not null default 'sighting' check (kind in ('sighting')),
  source text not null default 'public' check (source in ('public', 'pilot')),
  installation_hash text not null references public.installations(id_hash),
  from_estimate_id uuid,
  bus_id uuid references public.buses(id),
  submitted_bus_name text,
  destination_id smallint not null references public.destinations(id),
  stop_id int references public.stops(id),
  lat numeric(8,4),
  lng numeric(8,4),
  accuracy_m int,
  observed_at_device timestamptz not null,
  received_at_server timestamptz not null default now(),
  already_on_bus boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'valid', 'flagged', 'rejected')),
  eligible boolean not null default false,
  exclusion_reason text,
  validation_version text,
  group_id uuid references public.observation_groups(id)
);

create index idx_observations_received_at on public.observations (received_at_server);
create index idx_observations_install_received on public.observations (installation_hash, received_at_server);
create index idx_observations_dest_stop_obs on public.observations (destination_id, stop_id, observed_at_device);

-- Estimates (versioned)
create table public.estimates (
  id uuid primary key default gen_random_uuid(),
  stop_id int not null references public.stops(id),
  destination_id smallint not null references public.destinations(id),
  bus_id uuid references public.buses(id),
  estimated_arrival_at timestamptz not null,
  generated_at timestamptz not null default now(),
  valid_until timestamptz not null,
  method_version text not null,
  evidence jsonb not null default '{}'
);

-- Feedback
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  client_uuid uuid unique not null,
  estimate_id uuid not null references public.estimates(id),
  session_id uuid not null,
  installation_hash text not null references public.installations(id_hash),
  response text not null check (response in ('yes', 'no')),
  reason text check (reason in ('wrong_timing', 'wrong_destination', 'didnt_stop', 'wasnt_waiting')),
  eligible boolean not null default true,
  submitted_at timestamptz not null default now(),
  unique (installation_hash, estimate_id)
);

-- Config, admin, audit
create table public.estimation_config (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid
);

create table public.admin_users (
  user_id uuid primary key references auth.users(id),
  role text not null default 'admin'
);

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  actor uuid,
  action text not null,
  entity text not null,
  entity_id text,
  before jsonb,
  after jsonb,
  reason text,
  at timestamptz not null default now()
);

-- Enable RLS on every table (no anon/authenticated policies)
alter table public.destinations enable row level security;
alter table public.stops enable row level security;
alter table public.buses enable row level security;
alter table public.bus_aliases enable row level security;
alter table public.installations enable row level security;
alter table public.observation_groups enable row level security;
alter table public.observations enable row level security;
alter table public.estimates enable row level security;
alter table public.feedback enable row level security;
alter table public.estimation_config enable row level security;
alter table public.admin_users enable row level security;
alter table public.audit_events enable row level security;

-- Revoke all direct access from anon and authenticated
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from anon, authenticated;

alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;

-- Atomic, idempotent observation ingestion with IST-day daily limit (service_role only)
create or replace function public.ingest_observation(
  p_client_uuid uuid,
  p_kind text,
  p_source text,
  p_installation_hash text,
  p_from_estimate_id uuid,
  p_bus_id uuid,
  p_submitted_bus_name text,
  p_destination_id smallint,
  p_stop_id int,
  p_lat numeric,
  p_lng numeric,
  p_accuracy_m int,
  p_observed_at_device timestamptz,
  p_already_on_bus boolean,
  p_eligible boolean,
  p_exclusion_reason text,
  p_validation_version text,
  p_daily_limit int default 8
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := now();
  v_ist_day_start timestamptz;
  v_ist_day_end timestamptz;
  v_existing_id uuid;
  v_day_count int;
  v_final_eligible boolean := p_eligible;
  v_final_reason text := p_exclusion_reason;
  v_status text;
begin
  -- Serialize submissions per installation_hash for accurate IST-day limit counting
  perform pg_advisory_xact_lock(hashtextextended(p_installation_hash, 0));

  -- Upsert installation record
  insert into public.installations (id_hash, created_at, last_seen_at)
  values (p_installation_hash, v_now, v_now)
  on conflict (id_hash) do update set last_seen_at = v_now;

  -- Idempotency check before counting
  select id into v_existing_id
  from public.observations
  where client_uuid = p_client_uuid;

  if v_existing_id is not null then
    return jsonb_build_object('ok', true, 'duplicate', true);
  end if;

  -- IST calendar day window
  v_ist_day_start := ((v_now at time zone 'Asia/Kolkata')::date::timestamp at time zone 'Asia/Kolkata');
  v_ist_day_end := v_ist_day_start + interval '1 day';

  select count(*) into v_day_count
  from public.observations
  where installation_hash = p_installation_hash
    and received_at_server >= v_ist_day_start
    and received_at_server < v_ist_day_end;

  if v_day_count >= p_daily_limit then
    v_final_eligible := false;
    if v_final_reason is null then
      v_final_reason := 'over_daily_limit';
    end if;
  end if;

  v_status := case when v_final_eligible then 'valid' else 'flagged' end;

  insert into public.observations (
    client_uuid,
    kind,
    source,
    installation_hash,
    from_estimate_id,
    bus_id,
    submitted_bus_name,
    destination_id,
    stop_id,
    lat,
    lng,
    accuracy_m,
    observed_at_device,
    received_at_server,
    already_on_bus,
    status,
    eligible,
    exclusion_reason,
    validation_version
  )
  values (
    p_client_uuid,
    p_kind,
    p_source,
    p_installation_hash,
    p_from_estimate_id,
    p_bus_id,
    p_submitted_bus_name,
    p_destination_id,
    p_stop_id,
    p_lat,
    p_lng,
    p_accuracy_m,
    p_observed_at_device,
    v_now,
    p_already_on_bus,
    v_status,
    v_final_eligible,
    v_final_reason,
    p_validation_version
  )
  on conflict (client_uuid) do nothing;

  return jsonb_build_object('ok', true, 'duplicate', false, 'eligible', v_final_eligible);
end;
$$;

-- Atomic, idempotent feedback ingestion with IST-day soft cap (service_role only)
create or replace function public.ingest_feedback(
  p_client_uuid uuid,
  p_estimate_id uuid,
  p_session_id uuid,
  p_installation_hash text,
  p_response text,
  p_reason text,
  p_daily_limit int default 30
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := now();
  v_ist_day_start timestamptz;
  v_ist_day_end timestamptz;
  v_estimate_exists boolean;
  v_day_count int;
  v_eligible boolean := true;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_installation_hash || ':fb', 0));

  select exists(select 1 from public.estimates where id = p_estimate_id)
  into v_estimate_exists;

  if not v_estimate_exists then
    return jsonb_build_object('ok', false, 'code', 'unknown_estimate');
  end if;

  insert into public.installations (id_hash, created_at, last_seen_at)
  values (p_installation_hash, v_now, v_now)
  on conflict (id_hash) do update set last_seen_at = v_now;

  -- Silently ignore duplicate client_uuid or duplicate (installation_hash, estimate_id)
  if exists (
    select 1 from public.feedback
    where client_uuid = p_client_uuid
       or (installation_hash = p_installation_hash and estimate_id = p_estimate_id)
  ) then
    return jsonb_build_object('ok', true, 'duplicate', true);
  end if;

  v_ist_day_start := ((v_now at time zone 'Asia/Kolkata')::date::timestamp at time zone 'Asia/Kolkata');
  v_ist_day_end := v_ist_day_start + interval '1 day';

  select count(*) into v_day_count
  from public.feedback
  where installation_hash = p_installation_hash
    and submitted_at >= v_ist_day_start
    and submitted_at < v_ist_day_end;

  if v_day_count >= p_daily_limit then
    v_eligible := false;
  end if;

  insert into public.feedback (
    client_uuid,
    estimate_id,
    session_id,
    installation_hash,
    response,
    reason,
    eligible,
    submitted_at
  )
  values (
    p_client_uuid,
    p_estimate_id,
    p_session_id,
    p_installation_hash,
    p_response,
    p_reason,
    v_eligible,
    v_now
  )
  on conflict do nothing;

  return jsonb_build_object('ok', true, 'duplicate', false, 'eligible', v_eligible);
end;
$$;

revoke all on function public.ingest_observation(
  uuid, text, text, text, uuid, uuid, text, smallint, int, numeric, numeric, int, timestamptz, boolean, boolean, text, text, int
) from public, anon, authenticated;
grant execute on function public.ingest_observation(
  uuid, text, text, text, uuid, uuid, text, smallint, int, numeric, numeric, int, timestamptz, boolean, boolean, text, text, int
) to service_role;

revoke all on function public.ingest_feedback(
  uuid, uuid, uuid, text, text, text, int
) from public, anon, authenticated;
grant execute on function public.ingest_feedback(
  uuid, uuid, uuid, text, text, text, int
) to service_role;
