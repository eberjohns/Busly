# Phase 3 — Supabase backend

Prerequisite: Supabase project details (O-08). The project manager's assistant will guide the account/project setup; ask me for the URL, anon key and region when you need them, and never ask for or store the service-role key in the repo.

Run `/start-phase` for Phase 3 (branch `phase-3-supabase`). Plan first; wait for approval.

## Goal
A secure ingestion backend that honours the API contract exactly and stores everything append-only.

## Tasks
1. Supabase CLI project in `supabase/`; migrations from `docs/04-data-model.md` (adjust and document any deviation; **no routes tables**, D-18); RLS enabled everywhere; no anon policies on tables.
2. Two seeds: **production seed** = destinations + the three stops in `docs/catalogue.md`, no buses. **Test seed** (local/staging only) = `supabase/seed/test-catalogue.json` plus a loader that refuses to run against production (D-19).
3. Edge Functions (Deno, TypeScript): `submit-observation` (including optional rounded `lat/lng/accuracy_m`), `submit-feedback`, `get-catalogue` (bus list may be empty). Use the service role only inside functions. HMAC the installation id with `INSTALLATION_HASH_PEPPER`. Validate schema, destination, stop, timestamps (device time not in the future beyond tolerance, not older than configured max age), sanitise bus name, normalise to catalogue/alias while keeping original text.
4. Idempotency on `client_uuid`; IST-day daily limit of 8 including all submissions; 9th+ stored with `eligible=false, exclusion_reason='over_daily_limit'`; response is always `{ok:true}` for well-formed requests.
5. Pilot code: compare to `PILOT_CODE` secret; set `source='pilot'`.
6. Audit events for sensitive actions; structured error logging with no personal data.
7. Tests for each function (valid, duplicate, over-limit, malformed, future time, unknown bus, unknown stop). `supabase/README.md` with local setup and deploy steps.

## Constraints
No estimation logic yet beyond storing `eligible`/`status`. Never put secrets in the frontend or in git.

## Acceptance
See "Phase 3" in `docs/07-roadmap.md`.

## Finish
Run `/finish-phase`. Stop.
