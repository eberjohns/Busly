# Deployment — Cloudflare & Supabase

Frontend hosting uses **Cloudflare Workers static assets** (per `D-16`), connected to GitHub.

## Frontend Configuration
- **Project root:** `web/`
- **Build command:** `npm run build`
- **Build output directory:** `web/dist`
- **SPA fallback:** `web/wrangler.jsonc` (`assets.directory = "./dist"`, `assets.not_found_handling = "single-page-application"`, `"previews": {}`)
- **HTTP headers:** `web/public/_headers`
  - `no-cache` for `/index.html`, `/sw.js`, `/manifest.webmanifest`
  - `immutable` (`max-age=31536000`) for `/assets/*`
  - `Permissions-Policy: geolocation=(self)`
  - `X-Robots-Tag: noindex` (during pilot; **revert at public launch** in Phase 8 alongside `web/public/robots.txt`)

## Environments & Variables (Names Only — Never Commit Keys)
- **Cloudflare Worker Previews** (non-`main` branches, e.g. `npx wrangler preview` → `https://<branch>-busly-web.chembenzz4-ed9.workers.dev`, public):
  - Connected to the **staging** Supabase project.
  - Cloudflare Preview environment variables:
    - `VITE_SUPABASE_URL` (staging URL)
    - `VITE_SUPABASE_ANON_KEY` (staging publishable/anon key)
    - `VITE_USE_MOCK_API=false`
    - `VITE_COLLECT_ONLY=true`
- **Cloudflare Production** (`main` branch, `npx wrangler deploy` → `https://busly-web.chembenzz4-ed9.workers.dev`):
  - Connected to the **production** Supabase project (**no test seed**).
  - Cloudflare Production environment variables:
    - `VITE_SUPABASE_URL` (production URL)
    - `VITE_SUPABASE_ANON_KEY` (production publishable/anon key)
    - `VITE_USE_MOCK_API=false`
    - `VITE_COLLECT_ONLY=true`
- **Supabase Edge Function Secrets** (per environment, via `npx supabase@3.4.0 secrets set`):
  - `INSTALLATION_HASH_PEPPER` (random 32-byte hex; different per environment)
  - `PILOT_CODE` (semi-secret pilot code)
  - `BUSLY_SERVICE_KEY` (optional override if using `sb_secret_...` keys)
  - `ALLOWED_ORIGINS` (optional comma-separated CORS allow-list of exact `https://...` origins or `https://*-busly-web.<sub>.workers.dev` preview patterns; must be updated whenever the Cloudflare URL or a custom domain changes):
    ```bash
    # Staging / Production example
    npx supabase@3.4.0 secrets set ALLOWED_ORIGINS="https://busly-web.chembenzz4-ed9.workers.dev,https://*-busly-web.chembenzz4-ed9.workers.dev"
    ```

## Free-Plan Keepalive (`.github/workflows/keepalive.yml`)
Supabase's Free Plan pauses projects after 7 days of low **Postgres database activity**. Calling an Edge Function counts as activity **only when the function queries Postgres tables**. `.github/workflows/keepalive.yml` runs daily at `03:00 UTC` and calls production `get-catalogue` (which queries `destinations`, `stops`, `buses`, and `bus_aliases` in Postgres).
- Required **GitHub Repository Variables** (*Settings → Secrets and variables → Actions → Variables*):
  - `PROD_SUPABASE_URL`
  - `PROD_SUPABASE_ANON_KEY`

## Rollback
In the Cloudflare dashboard under **Deployments**, select the previous known-good deployment and choose **Rollback to this deployment** (or revert the commit on `main` and let Git-connected builds redeploy).

---

## Manual Android Chrome PWA Test Script
Run against an HTTPS Cloudflare preview URL on a real Android phone:

1. **Installability:** Open the preview URL in Android Chrome. Confirm the footer shows **Add to Home Screen** (or Chrome's install prompt appears). Install the app, open it from the home screen, and confirm **Add to Home Screen** is no longer shown in standalone mode.
2. **Offline shell:** With the app opened once, enable Airplane Mode, close and reopen the installed PWA. Confirm the app shell loads without a browser offline error, cached estimates show the **Offline** chip and dimmed values (or `"—"` / `"No buses yet"` if cache is older than 60 min).
3. **Offline report survival & single delivery:** While still in Airplane Mode, open **Add Bus**, select a destination, and submit. Confirm the Confirmation screen says `"Will send when you're online."`. Force-close the app, disable Airplane Mode, and reopen the app. Confirm the outbox flushes once (no duplicate submission).
4. **Pilot link:** Open `/?pilot=test-code` once. Confirm `?pilot=` is stripped from the address bar while any other query params or `#hash` remain, and no visible UI difference appears.
