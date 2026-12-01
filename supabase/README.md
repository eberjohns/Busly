# BUSLY — Supabase Backend

## Prerequisites

- **Docker** (for local Supabase Postgres + Edge Runtime)
- **Deno** (v2+):
  - Windows (PowerShell): `irm https://deno.land/install.ps1 | iex`
  - macOS / Linux: `curl -fsSL https://deno.land/install.sh | sh`
- **Supabase CLI (pinned):** `npx supabase@3.4.0 <command>`

## JWT Verification & Public Browser Client (`verify_jwt = false`)

Supabase now separates **API Keys** (`sb_publishable_...` / `sb_secret_...`) from
**Asymmetric JWT Signing Keys** (Auth user tokens verified via JWKS). Publishable keys
(`sb_publishable_...`) are **not JWTs**.

Because BUSLY's public ingestion and catalogue endpoints (`submit-observation`,
`submit-feedback`, `get-catalogue`) are called by **unauthenticated** student browsers (no
user login), `supabase/config.toml` sets `verify_jwt = false` for those three functions:

- The browser sends the `apikey` header (`sb_publishable_...` or legacy `anon` key) and
  **never** sends a fake `Authorization: Bearer` user JWT.
- Each function enforces: CORS origin allow-list, `application/json` + 4 KB body cap,
  strict schema validation, HMAC hashing of `installation_id`, and writes via
  `SUPABASE_SERVICE_ROLE_KEY` into `security definer` SQL functions (`search_path = ''`).

## Local Setup & Integration Tests

1. Start local Supabase (runs migrations + `seed.sql`):
   ```bash
   npx supabase@3.4.0 start
   ```
2. Create `supabase/functions/.env.local` (gitignored) with local secrets:
   ```bash
   INSTALLATION_HASH_PEPPER=$(openssl rand -hex 32)
   PILOT_CODE=local-pilot-code
   ```
3. Serve Edge Functions locally:
   ```bash
   npx supabase@3.4.0 functions serve --env-file supabase/functions/.env.local
   ```
4. Run pure unit tests + lint + fmt (CI):
   ```bash
   deno fmt --check --config supabase/deno.json supabase/
   deno lint --config supabase/deno.json supabase/
   deno test --config supabase/deno.json --allow-env --allow-read supabase/functions/_shared/unit_test.ts
   ```
5. Run local integration & RLS tests (requires `supabase start` + `functions serve`
   running):
   ```bash
   # Export SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY from `npx supabase@3.4.0 status -o env`
   deno test --config supabase/deno.json --allow-net --allow-env supabase/tests/integration_test.ts
   ```
6. Optional test seed loader (refuses non-local/non-allowlisted URLs):
   ```bash
   deno run --config supabase/deno.json --allow-env --allow-net --allow-read supabase/seed/load-test-seed.ts
   ```

## Staging Deployment Commands (Run in Your Own Terminal)

Generate secrets first:

```bash
openssl rand -hex 32   # use for INSTALLATION_HASH_PEPPER
openssl rand -hex 16   # use for PILOT_CODE
```

Run these commands for **STAGING** (replace `<staging-project-ref>` and secret values;
`db push --remote` applies `20261201000003_service_role_grants.sql`, which explicitly
grants `public` schema/table/sequence privileges to `service_role` while keeping
`anon`/`authenticated` revoked):

```bash
npx supabase@3.4.0 login
npx supabase@3.4.0 link --project-ref <staging-project-ref>
npx supabase@3.4.0 db push --remote
npx supabase@3.4.0 secrets set INSTALLATION_HASH_PEPPER=<your-pepper> PILOT_CODE=<your-pilot-code>
# Optional override if your project uses the new sb_secret_... keys
# (secrets starting with SUPABASE_ cannot be set via `secrets set`):
# npx supabase@3.4.0 secrets set BUSLY_SERVICE_KEY=<your-sb_secret-key>
npx supabase@3.4.0 functions deploy submit-observation submit-feedback get-catalogue
```

### Staging `curl` Smoke Tests

Replace `<staging-project-ref>` and `<publishable-or-anon-key>`:

```bash
# 1. get-catalogue
curl -i "https://<staging-project-ref>.supabase.co/functions/v1/get-catalogue" \
  -H "apikey: <publishable-or-anon-key>"

# 2. submit-observation (valid)
curl -i -X POST "https://<staging-project-ref>.supabase.co/functions/v1/submit-observation" \
  -H "Content-Type: application/json" \
  -H "apikey: <publishable-or-anon-key>" \
  -d '{"client_uuid":"11111111-1111-4111-8111-111111111111","installation_id":"smoke-1","kind":"sighting","bus_name":"KLM Travels","destination":"vadakke","stop_slug":"college-front-gate","observed_at":"'"$(date -u +%Y-%m-%dT%H:%M:%SZ)"'","already_on_bus":false}'

# 3. submit-observation (malformed -> 400)
curl -i -X POST "https://<staging-project-ref>.supabase.co/functions/v1/submit-observation" \
  -H "Content-Type: application/json" \
  -H "apikey: <publishable-or-anon-key>" \
  -d '{"kind":"sighting"}'
```
