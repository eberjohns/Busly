# Roadmap and acceptance criteria

One branch, one PR, one approval per phase. Do not start a phase before the previous one is merged.

**Sequencing logic (D-20):** the pilot team collects real data on the real hosted system, so the app must be deployed and collecting **before** estimates exist. Estimation is built on synthetic data first and switched on after the pilot data supports it.

## Phase 0 — Foundation ✅
Repo, docs, decisions, prompts.

## Phase 1 — Frontend on mock data
Scaffold `web/` (Vite, React, TS strict, Tailwind, ESLint, Prettier, Vitest, `copy.ts`, tokens). `ApiClient` + `MockApi` with scenarios (`?scenario=normal|sparse|empty|offline`, dev only). All screens and states in `docs/02-product-spec.md`, including the optional location icon (mock behaviour). CI.
**Accept:** every screen/state renders at 360×640 and 390×844 · minutes only · pills right of the heading · first-load picker saves a stop · destination required · edit pencil prefills the form · no forbidden words · unit tests for minutes formatting, filtering, snapshot eligibility · Lighthouse mobile performance and accessibility ≥ 90 on Home measured on the production build (D-22).

## Phase 2 — PWA and offline
Service worker, manifest/icons, install link, installation UUID, IndexedDB outbox with idempotent retry/backoff against `MockApi` (observations and feedback), answered feedback ids persisted across reloads, offline chip, queued confirmation, pilot-code capture (`/?pilot=`) stored locally, minimal Cloudflare preview deploy (`web/wrangler.jsonc`, `web/public/_headers`, `docs/deploy.md`) so the PWA can be tested on a phone over HTTPS.
**Accept:** shell loads offline after first visit · an offline report survives reload and is sent exactly once · cached estimates never look fresh · installable on Android Chrome · pilot code stored and stripped from URL · answered feedback persists across reloads.

## Phase 3 — Supabase ingestion
Migrations (no routes tables), RLS, production seed (destinations + 3 stops), local/staging test seed from `test-catalogue.json`, Edge Functions `submit-observation`, `submit-feedback`, `get-catalogue`, validation (schema, idempotency, daily limit, timestamp plausibility, name normalisation), installation hashing, pilot code, optional location fields, audit events.
**Accept:** contract in `docs/03-architecture.md` honoured exactly · duplicate `client_uuid` writes once · 9th submission stored ineligible but response `ok` · anon has no table access · tests pass · setup works from a clean clone.
_The assistant guides the Supabase project setup at the start of this phase._

## Phase 4 — Integration, Cloudflare deploy, pilot launch (collect-only)
`SupabaseApi` behind `VITE_USE_MOCK_API`; outbox wired to real functions; deploy to **Cloudflare** (preview per PR, production from `main`, `web/wrangler.jsonc` SPA fallback, `web/public/_headers`); staging vs production Supabase separation; collect-only mode (estimates hidden, tiles "—", list "No buses yet"); minimal pilot kit (how to get the pilot link, one-page observation protocol); basic monitoring via Cloudflare/Supabase logs; Supabase Studio is the interim data viewer.
**Accept:** a report submitted from a real phone on the deployed site lands in the database with correct fields and `source='pilot'` when opened via the pilot link · offline then online delivers once · production contains no test data · pilot kit reviewed by the project manager.
**Then the pilot runs for a few days before Phase 5 calibration.**

## Phase 5 — Estimation v1
Clustering, outlier handling, historical schedule per stop, same-stop live evidence, thresholds, expiry, `compute-estimates`, `get-estimates`, `estimation_config` with `estimates_enabled` flag, synthetic data generator from `test-catalogue.json`, calibration notebook/script that reads real pilot data and reports suggested parameter values.
**Accept:** `docs/05-estimation.md` §Testing passes · no data ⇒ no estimate · stale ⇒ withdrawn · parameters read from config, none hard-coded · every estimate carries `method_version` · plain-language method README · estimates stay off in production until the project manager flips the flag.

## Phase 6 — Feedback
Page-session snapshot, visibility-aware prompts, one at a time, dismiss/answered suppression, feedback stored against the snapshot's `estimate_id`, end-to-end tests covering SRS TC-01…TC-16 (automated where practical).
**Accept:** behaviour matches `docs/03-architecture.md` §Feedback exactly.

## Phase 7 — Admin dashboard
`/admin` lazy-loaded, Supabase Auth, `admin_users` RLS. Overview, Reports (search/filter/reasons/source), Buses (promote names, merge aliases, activate), Stops, Analytics (volume, coverage, error vs pilot ground truth), Settings (config keys incl. `estimates_enabled`), audit log.
**Accept:** non-admin cannot reach data (tested) · config changes audited · public bundle excludes admin code · no admin metric in the public app.

## Phase 8 — Hardening and public launch
Security review (RLS, inputs, secrets, dependencies), backups and tested restore, privacy + retention pages (incl. optional location), real Contact Us channel, real-device matrix (current and older Android, iOS Safari smoke), performance budget, launch checklist from SRS §13.2, rollback notes.
**Accept:** launch checklist complete · production/staging separate · honest cold-start behaviour.
