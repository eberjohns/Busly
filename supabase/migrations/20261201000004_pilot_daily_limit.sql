-- BUSLY Phase 4: Separate daily limit for trusted pilot submissions (default 60)

insert into public.estimation_config (key, value)
values ('pilot_daily_limit', '60'::jsonb)
on conflict (key) do nothing;
