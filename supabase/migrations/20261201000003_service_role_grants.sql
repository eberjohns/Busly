-- Explicit service_role grants: we do not depend on platform default privileges;
-- anon/authenticated remain revoked; service_role is server-side only.

grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
