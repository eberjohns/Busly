# Phase 5 — Estimation v1

Prerequisite: some real pilot data exists (or you work on synthetic data and tell me what real data you still need).

Run `/start-phase` for Phase 5 (branch `phase-5-estimation`). Plan first; wait for approval.

## Goal
Implement `v1-baseline` from `docs/05-estimation.md` as transparent, tested, configurable code, ready to switch on when the data supports it.

## Tasks
1. Duplicate clustering into `observation_groups` (median event time; corroboration internal only).
2. Robust outlier handling (median/IQR/MAD): flag and retain; exclude only per config.
3. Historical schedule per stop by (bus or destination, day type, time-of-day band) with recency decay; admin-managed holidays table for day types.
4. Same-stop live evidence; thresholds (`min_samples`, `max_spread_min`); expiry. **No route order and no seeded offsets (D-18).** Build learned stop-to-stop offsets (v1.1) only as an optional module, off by default.
5. `compute-estimates` (post-ingest debounced + scheduled every 1–2 min) and `get-estimates` returning exactly the public shape; gated by `estimates_enabled`.
6. All parameters in `estimation_config`; every estimate stores `method_version` and internal evidence.
7. Synthetic generator built from `supabase/seed/test-catalogue.json` (`generator_hints`) producing duplicate bursts, blank/misspelled names, outliers, other-stop reports, weekday/Saturday/Sunday patterns. Unit and integration tests per `docs/05-estimation.md` §Testing.
8. A calibration script that reads real pilot data (`source='pilot'`) and reports suggested values for every placeholder, with plain-language output.
9. Update `docs/05-estimation.md` with the final algorithm in plain language and a table of every placeholder and how it was or will be calibrated.

## Constraints
No ML, no "late" indicator, already-on-bus unused, public responses never expose counts/scores/evidence. Keep `estimates_enabled` false in production.

## Acceptance
See "Phase 5" in `docs/07-roadmap.md`.

## Finish
Run `/finish-phase`. Stop.
