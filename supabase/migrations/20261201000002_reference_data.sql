-- BUSLY Phase 3: Idempotent Reference Data Migration (destinations, 3 initial stops, config defaults)
-- No buses are seeded in production (D-18).

insert into public.destinations (slug, name)
values
  ('vadakke', 'Vadakke Stand'),
  ('shakthan', 'Shakthan Stand')
on conflict (slug) do update set name = excluded.name;

insert into public.stops (slug, name, active, sort_order)
values
  ('college-front-gate', 'College Front Gate', true, 1),
  ('swapna-stop', 'Swapna Stop', true, 2),
  ('jilla-hospital-stop', 'Jilla Hospital Stop', true, 3)
on conflict (slug) do update
  set name = excluded.name,
      sort_order = excluded.sort_order;

insert into public.estimation_config (key, value)
values
  ('estimates_enabled', 'false'::jsonb),
  ('daily_limit', '8'::jsonb),
  ('feedback_daily_limit', '30'::jsonb),
  ('max_report_age_hours', '12'::jsonb),
  ('future_tolerance_min', '5'::jsonb),
  ('feedback_grace_min', '5'::jsonb),
  ('duplicate_window_min', '3'::jsonb),
  ('fresh_window_min', '20'::jsonb),
  ('history_half_life_days', '14'::jsonb),
  ('min_samples', '5'::jsonb),
  ('max_spread_min', '6'::jsonb),
  ('outlier_k', '3.5'::jsonb),
  ('min_pairs', '15'::jsonb),
  ('estimate_ttl_min', '30'::jsonb)
on conflict (key) do nothing;
