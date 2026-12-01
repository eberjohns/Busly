# Data model (guidance — finalise as versioned migrations in Phase 3)

Conventions: UUID primary keys, `timestamptz` everywhere (store UTC, display Asia/Kolkata), no hard deletes of observations, RLS enabled on all tables, no public write policies.

```sql
-- Catalogue
create table destinations (id smallserial primary key, slug text unique not null, name text not null);
create table stops (
  id serial primary key, slug text unique not null, name text not null,
  lat numeric, lng numeric, active boolean not null default true, sort_order int not null default 0);
create table buses (
  id uuid primary key default gen_random_uuid(), canonical_name text unique not null,
  active boolean not null default true, created_at timestamptz not null default now());
create table bus_aliases (
  id uuid primary key default gen_random_uuid(),
  bus_id uuid not null references buses(id) on delete cascade,
  alias_normalized text unique not null);
-- No routes / route_stops tables in the MVP (D-18). Stop order and inter-stop travel times are
-- not collected or seeded; any offsets are learned later from paired observations.

-- Identity (soft, hashed)
create table installations (
  id_hash text primary key, created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now());

-- Observations (append-only)
create table observation_groups (
  id uuid primary key default gen_random_uuid(),
  bus_id uuid references buses(id), destination_id smallint not null references destinations(id),
  stop_id int references stops(id),
  event_at timestamptz not null,           -- robust (median) event time
  window_start timestamptz not null, window_end timestamptz not null,
  corroboration_count int not null default 1, status text not null default 'open');

create table observations (
  id uuid primary key default gen_random_uuid(),
  client_uuid uuid unique not null,                      -- idempotency
  kind text not null default 'sighting' check (kind in ('sighting')),
  source text not null default 'public' check (source in ('public','pilot')),
  installation_hash text not null references installations(id_hash),
  from_estimate_id uuid,                                  -- D-15 link to the row it was prefilled from
  bus_id uuid references buses(id),
  submitted_bus_name text,                                -- original text always kept
  destination_id smallint not null references destinations(id),
  stop_id int references stops(id),
  lat numeric(8,4), lng numeric(8,4), accuracy_m int,     -- optional, user-initiated, rounded (D-08)
  observed_at_device timestamptz not null,
  received_at_server timestamptz not null default now(),
  already_on_bus boolean not null default false,
  status text not null default 'pending' check (status in ('pending','valid','flagged','rejected')),
  eligible boolean not null default false,
  exclusion_reason text,                                  -- machine-readable, e.g. over_daily_limit, stale, future_time, outlier
  validation_version text,
  group_id uuid references observation_groups(id));
create index on observations (received_at_server);
create index on observations (installation_hash, received_at_server);
create index on observations (destination_id, stop_id, observed_at_device);

-- Estimates (versioned)
create table estimates (
  id uuid primary key default gen_random_uuid(),
  stop_id int not null references stops(id), destination_id smallint not null references destinations(id),
  bus_id uuid references buses(id),
  estimated_arrival_at timestamptz not null,
  generated_at timestamptz not null default now(), valid_until timestamptz not null,
  method_version text not null, evidence jsonb not null default '{}');   -- internal only

-- Feedback
create table feedback (
  id uuid primary key default gen_random_uuid(), client_uuid uuid unique not null,
  estimate_id uuid not null references estimates(id), session_id uuid not null,
  installation_hash text not null,
  response text not null check (response in ('yes','no')),
  reason text check (reason in ('wrong_timing','wrong_destination','didnt_stop','wasnt_waiting')),
  submitted_at timestamptz not null default now());

-- Config, admin, audit
create table estimation_config (key text primary key, value jsonb not null, updated_at timestamptz not null default now(), updated_by uuid);
create table admin_users (user_id uuid primary key references auth.users(id), role text not null default 'admin');
create table audit_events (
  id uuid primary key default gen_random_uuid(), actor uuid, action text not null,
  entity text not null, entity_id text, before jsonb, after jsonb, reason text,
  at timestamptz not null default now());
```

## Rules
- **Idempotency:** `client_uuid` unique; a duplicate returns `ok` and writes nothing.
- **Daily limit:** count rows per `installation_hash` where `received_at_server` falls in the same IST calendar day; the 9th and later (`daily_limit = 8` for public, `pilot_daily_limit = 60` for `source='pilot'`) are stored with `eligible=false, exclusion_reason='over_daily_limit'` (D-06).
- **Never delete** rejected/over-limit/outlier rows; mark them.
- **Seed (production):** destinations (2 rows) and the three initial stops from `docs/catalogue.md`. **No buses** are seeded in production (D-18).
- **Seed (local/staging only):** `supabase/seed/test-catalogue.json` fictional buses and generated test observations (D-19). Guard the loader so it refuses to run against production.
- **Buses grow from reports:** unknown `submitted_bus_name` stays with `bus_id = null`; admins (or a simple frequency rule, later) promote names to `buses` and merge spellings into `bus_aliases`.
- **Pilot source:** `pilot_code` is compared server-side to the `PILOT_CODE` secret; match → `source='pilot'`.
- **Public access:** no policies for `anon` on any table. Public data only via Edge Functions.
- **Estimation config** keys listed in `docs/05-estimation.md`; every estimate stores `method_version`.
