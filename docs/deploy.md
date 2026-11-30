# Deployment — Cloudflare

Frontend hosting uses **Cloudflare Workers static assets** (per `D-16`), connected to GitHub.

## Configuration
- **Project root:** `web/`
- **Build command:** `npm run build`
- **Build output directory:** `web/dist`
- **SPA fallback:** `web/wrangler.jsonc` (`assets.directory = "./dist"`, `assets.not_found_handling = "single-page-application"`)
- **HTTP headers:** `web/public/_headers`
  - `no-cache` for `/index.html`, `/sw.js`, `/manifest.webmanifest`
  - `immutable` (`max-age=31536000`) for `/assets/*`
  - `Permissions-Policy: geolocation=(self)`
- **Environment variables:** `VITE_*` variables are configured in the Cloudflare dashboard (preview vs production). Server secrets (`SUPABASE_SERVICE_ROLE_KEY`, `INSTALLATION_HASH_PEPPER`, `PILOT_CODE`) live only in Supabase Edge Function secrets.

## Environments & Commands
- **Preview (Worker Previews):** Every non-`main` branch deploys via `npx wrangler preview` (inside `web/`). Preview URLs are public and follow `<branch>-busly-web.<account-subdomain>.workers.dev`.
- **Production:** `main` deploys via `npx wrangler deploy` (inside `web/`).

## Rollback
In the Cloudflare dashboard under **Deployments**, select the previous known-good deployment and choose **Rollback to this deployment** (or revert the commit on `main` and let Git-connected builds redeploy).

---

## Manual Android Chrome PWA Test Script
Run against an HTTPS Cloudflare preview URL on a real Android phone:

1. **Installability:** Open the preview URL in Android Chrome. Confirm the footer shows **Add to Home Screen** (or Chrome's install prompt appears). Install the app, open it from the home screen, and confirm **Add to Home Screen** is no longer shown in standalone mode.
2. **Offline shell:** With the app opened once, enable Airplane Mode, close and reopen the installed PWA. Confirm the app shell loads without a browser offline error, cached estimates show the **Offline** chip and dimmed values (or `"—"` / `"No buses yet"` if cache is older than 60 min).
3. **Offline report survival & single delivery:** While still in Airplane Mode, open **Add Bus**, select a destination, and submit. Confirm the Confirmation screen says `"Will send when you're online."`. Force-close the app, disable Airplane Mode, and reopen the app. Confirm the outbox flushes once (no duplicate submission).
4. **Pilot link:** Open `/?pilot=test-code` once. Confirm `?pilot=` is stripped from the address bar while any other query params or `#hash` remain, and no visible UI difference appears.
