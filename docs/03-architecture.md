# Architecture

```
Phone (React + Vite PWA)
  ├─ Service worker: app shell + last public data cache
  ├─ IndexedDB: outbox (reports, feedback), snapshot, answered feedback ids
  ├─ localStorage: installation UUID, preferred stop (non-sensitive only)
  └─ ApiClient ──HTTPS──> Supabase Edge Functions ──> Postgres
                              ├─ submit-observation   (validate, idempotency, limit, store)
                              ├─ submit-feedback
                              ├─ get-estimates        (public, minimal shape)
                              ├─ get-catalogue        (buses, stops, destinations; cacheable)
                              └─ compute-estimates    (after ingest + scheduled every 1–2 min)
Admin (/admin, lazy-loaded) ──Supabase Auth + RLS──> admin queries
```

## Frontend structure (`web/src`)
```
api/        ApiClient interface, MockApi, SupabaseApi, types
domain/     pure logic: time.ts (minutes format), filter.ts, snapshot.ts, outbox.ts, limits.ts
storage/    idb wrapper, installation id, preferences
features/   home/, add/, feedback/, team/, stop-picker/, admin/
components/ Button, Tile, BusRow, Pill, Sheet, Modal, Chip, Skeleton
copy.ts     ALL student-facing strings
theme/      tokens (see 06-design-system.md)
```

## Installation id
Random `crypto.randomUUID()` on first run, stored in localStorage (mirrored to IndexedDB). Sent with each submission. Server stores only `HMAC_SHA256(pepper, id)`. It is a soft anti-abuse aid, not an identity; clearing data creates a new one. No fingerprinting, no IP-only limits.

## Public API contracts
All JSON. Errors: `{ ok:false, code:"invalid_payload"|"server_error" }`.

**POST `/submit-observation`**
```json
{ "client_uuid":"uuid", "installation_id":"uuid", "kind":"sighting",
  "bus_name":"KLM Travels | null", "destination":"vadakke|shakthan",
  "stop_slug":"college-front-gate | null", "observed_at":"ISO-8601 with tz",
  "already_on_bus":false, "from_estimate_id":"uuid | null", "pilot_code":"string | null",
  "lat":10.5276, "lng":76.2144, "accuracy_m":25 }   // lat/lng/accuracy_m all optional, rounded to 4 decimals client-side
```
Returns `200 {"ok":true}` for **any well-formed request**, including duplicates (idempotent on `client_uuid`) and over-limit ones (stored, flagged). `400` only for malformed payloads. Client retries on network errors/5xx, never on 400.

**POST `/submit-feedback`**
```json
{ "client_uuid":"uuid", "installation_id":"uuid", "session_id":"uuid",
  "estimate_id":"uuid", "response":"yes|no",
  "reason":"wrong_timing|wrong_destination|didnt_stop|wasnt_waiting|null" }
```

**GET `/get-estimates?stop=<slug>`**
```json
{ "server_time":"ISO", "generated_at":"ISO",
  "tiles": { "vadakke": {"estimate_id":"uuid","arrival_at":"ISO"} | null,
             "shakthan": null },
  "buses": [ {"estimate_id":"uuid","bus_name":"string|null","destination":"vadakke",
              "arrival_at":"ISO"} ] }
```
Never includes counts, scores, evidence or raw observations. Client computes `minutes = round((arrival_at − (now + serverOffset)) / 60000)`; `< 1` → "Now"; past-expiry items are dropped.

**GET `/get-catalogue`** → `{ destinations, stops:[{slug,name}], buses:[{name, aliases}] }` (cached; used for autocomplete and the stop picker). Stops carry no route order (D-18); the bus list may be empty at the start.

## Offline outbox
- IndexedDB store `outbox`: `{ client_uuid, type:"observation|feedback", payload, created_at, attempts, next_attempt_at }`.
- Generate `client_uuid` **before** sending or queueing; reuse on every retry.
- Flush on: app start, `online` event, `visibilitychange→visible`, after each enqueue, and Background Sync when supported.
- Backoff: exponential with jitter (e.g. 5 s → 5 min cap); drop only on `400`.
- Confirmation screen shows "queued" copy only when the item is still in the outbox at navigation time.
- Service worker caches the app shell and last `get-estimates`/`get-catalogue` responses (stale-while-revalidate). Cached estimate data is flagged `fromCache` and rendered as "Offline" (never as fresh).

## Feedback (visibility-aware, snapshot-based)
1. On first successful load of a **page session**, store a snapshot: `[{estimate_id, arrival_at, bus label, destination}]` and a random `session_id`.
2. A snapshot item becomes eligible when `now > arrival_at + graceMinutes` (config, default placeholder 5 min) **and** `document.visibilityState === "visible"` **and** the page is active (recent interaction or focus).
3. Show **one** prompt at a time. Dismiss suppresses that item for the session. Feedback is single-send per prompt (D-21): **Yes** sends `{yes}`, **No** sends `{no}`, and a reason chip sends `{no, reason}`; each closes the prompt and marks the estimate answered (never asked again; persist ids).
4. Never prompt for items not in the snapshot. Feedback references the snapshot's `estimate_id`, not "the latest bus record".
5. "Wasn't waiting" is a valid neutral answer; it is never counted as "the bus did not arrive".

## Security and privacy
- Public clients cannot write core tables. All writes go through Edge Functions using the service role (server-side only).
- RLS on every table; the public role has no direct table access. Public reads go through Edge Functions (or a minimal view) that return only the shapes above.
- Admin: Supabase Auth + `admin_users` role check in RLS and in functions.
- Validate and sanitise all text (bus name length, characters). Constrain destination to the catalogue.
- Secrets only in Edge Function secrets. HTTPS only. Rate/abuse signals: installation hash, IP as a coarse signal only.

## Pilot mode (D-20)
Opening `/?pilot=<code>` stores the code in localStorage and strips it from the URL. It is sent as `pilot_code` with observations. The server compares it to the `PILOT_CODE` secret; a match sets `source='pilot'`. No visible UI change. Never log or display the code.

## Location (D-08)
The Add form has one pin icon next to "Seen at". Tapping it calls `navigator.geolocation.getCurrentPosition` once (no watch, no background). On success: round to 4 decimals, send `lat/lng/accuracy_m`, show a small check on the icon. On denial or failure: do nothing visible. Never request location on load or when viewing buses. A stop selection is still the primary signal.

## Hosting (D-16)
Frontend on **Cloudflare** (Workers static assets or Pages, recorded in `docs/deploy.md`): `web/` as project root, Vite build output `web/dist`, SPA fallback via `web/wrangler.jsonc` (`assets.directory "./dist"`, `assets.not_found_handling "single-page-application"`), headers via `web/public/_headers`, preview URL per branch/PR, production from `main`. `VITE_*` variables set in the Cloudflare dashboard; server secrets only in Supabase.

## Environments
`dev` (local Supabase CLI) · `staging` (Cloudflare preview + test Supabase project, may hold test data) · `production` (real pilot and public data; **no test seed**). Migrations versioned in `supabase/migrations`. Backups configured and a restore tested before launch.
