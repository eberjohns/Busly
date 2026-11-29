# Phase 4 — Integration, Cloudflare deploy, pilot launch (collect-only)

Run `/start-phase` for Phase 4 (branch `phase-4-integration-pilot`). Plan first; wait for approval. The project manager's assistant will guide the Cloudflare and Supabase account steps; ask when you need an account-level action rather than guessing.

## Goal
The real app, deployed, collecting real pilot data. No estimates are published yet (D-20).

## Tasks
1. Implement `SupabaseApi` against the real functions; select via `VITE_USE_MOCK_API`. Keep `MockApi` for dev and tests.
2. Wire the outbox to `submit-observation`. Pilot code flows through as `pilot_code`.
3. Collect-only mode: a config/env flag makes `getEstimates` return nothing, so tiles show "—" and the list shows "No buses yet". No student-facing explanation text. The app remains useful for reporting.
4. Cloudflare: project root `web/`, Vite build output `web/dist`, SPA fallback via `web/wrangler.jsonc` (`assets.directory "./dist"`, `assets.not_found_handling "single-page-application"`), headers via `web/public/_headers`, preview URL per branch/PR, production from `main`, `VITE_*` variables set in the Cloudflare dashboard. Document in `docs/deploy.md`, including how to roll back.
5. Environments: staging (Cloudflare preview + test Supabase project, may hold test data) and production (no test seed). Document the secret list and where each lives.
6. Pilot kit in `docs/pilot-kit.md`: how a pilot member opens the private pilot link once, a one-page observation protocol (when to submit, what to select, honest "unknown bus" use), and a first-days data-quality checklist.
7. Interim viewing: document SQL queries/Supabase Studio views the project manager can use to inspect reports until the admin dashboard exists.
8. Smoke test on a real Android phone against production; record results.

## Constraints
No estimation logic. No admin UI. Production must contain no test data.

## Acceptance
See "Phase 4" in `docs/07-roadmap.md`.

## Finish
Run `/finish-phase`. Stop. The pilot then runs for a few days.
