-- Local development seed only (D-19).
-- Loads fictional buses and aliases from test-catalogue.json; never run in production.

insert into public.buses (canonical_name, active)
values
  ('KLM Travels', true),
  ('Town Express', true),
  ('Green Line', true),
  ('Test Bus 04', true),
  ('Test Bus 05', true),
  ('Test Bus 06', true)
on conflict (canonical_name) do nothing;

insert into public.bus_aliases (bus_id, alias_normalized)
select b.id, a.alias
from (
  values
    ('KLM Travels', 'klm travels'),
    ('KLM Travels', 'klm'),
    ('KLM Travels', 'k l m'),
    ('Town Express', 'town express'),
    ('Town Express', 'town exp'),
    ('Town Express', 'townexpress'),
    ('Green Line', 'green line'),
    ('Green Line', 'greenline'),
    ('Green Line', 'green'),
    ('Test Bus 04', 'test bus 04'),
    ('Test Bus 04', 'tb4'),
    ('Test Bus 05', 'test bus 05'),
    ('Test Bus 05', 'tb5'),
    ('Test Bus 06', 'test bus 06'),
    ('Test Bus 06', 'tb6')
) as a(canonical_name, alias)
join public.buses b on b.canonical_name = a.canonical_name
on conflict (alias_normalized) do nothing;
