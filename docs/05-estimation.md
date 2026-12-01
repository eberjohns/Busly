# Estimation v1 (`v1-baseline`) — explainable, rules-based

> Every number below is a **placeholder for pilot calibration**, stored in `estimation_config`. Do not hard-code them and do not present them as validated. No ML in v1.

## Goal
For a given **stop** (viewing stop, D-02), produce the next defensible estimated arrival per destination and per bus, or nothing.

## Operating phases
1. **Collect-only (pilot):** ingestion runs, estimates are not published; student screens show "—" / "No buses yet".
2. **Estimation v1 on:** switched on by a config flag (`estimates_enabled`) once pilot data supports at least one defensible slot; calibrate placeholders from real pilot data first.

Before real data exists, the algorithm is developed and tested against **synthetic data** generated from `supabase/seed/test-catalogue.json`.

## Pipeline
1. **Eligibility.** Use observations with `status='valid' AND eligible=true`. Exclusions are recorded, never deleted (over limit, future timestamp, too old for live use, failed schema, outlier).
2. **Normalise.** Map `submitted_bus_name` to a catalogue bus via normalised name/alias; keep original text. Unknown stays `bus_id = null`.
3. **Cluster duplicates** into `observation_groups`: same destination + stop (+ bus when known) within `duplicate_window_min` (placeholder 3). One group = one real bus event; event time = **median** of member device times. Do not merge when identity and location are both unknown and evidence is weak. Corroboration is internal only.
4. **Outliers.** Robust checks (median, IQR, MAD) within a context (bus, destination, stop, day type, time-of-day band). Flag, keep, and exclude from calculation only when beyond `outlier_k` × MAD (placeholder 3.5). One report must never dominate.
5. **Two evidence sources**
   - **Live sightings (same stop only in v1):** a fresh group at the viewing stop *T* (age ≤ `fresh_window_min`, placeholder 20) is evidence about that stop's pattern; it updates the expected time of the matching schedule slot. Sightings at other stops are stored and used for history at *their own* stop only. There is no route order or seeded travel time (D-18). **v1.1 (after pilot, optional):** learn `offset(S→T)` as the median gap between paired groups of the same bus at *S* and *T* on the same day, enabled per pair only when `min_pairs` is met (placeholder 15).
   - **Historical schedule:** for each (bus or destination, stop, day_type, time-of-day band), keep the recency-weighted median of past event times-of-day (decay half-life `history_half_life_days`, placeholder 14). Future expected arrivals = typical times-of-day not yet passed today.
6. **Combine.** Prefer live evidence when fresh; fall back to history when live is absent. Weight by recency, independent corroboration, consistency, bus-identity certainty, location certainty, and `source='pilot'` (higher). Day types: weekday / Saturday / Sunday / holiday (admin-managed list).
7. **Thresholds.** Publish only if `n ≥ min_samples` (placeholder 5) **and** spread (MAD) ≤ `max_spread_min` (placeholder 6). Otherwise publish nothing for that item (tile shows "—").
8. **Expiry.** Each estimate has `valid_until`; withdraw or recompute when past. Absence of recent reports does **not** mean a bus is late or gone. No "late" indicator in MVP.
9. **Store** `estimated_arrival_at`, `generated_at`, `valid_until`, `method_version`, `evidence` (internal jsonb: sample size, spread, sources).

## Tiles vs list
Each tile = earliest published estimate for that destination at the viewing stop. It need not equal the first list row's bus.

## Already-on-bus flag
Stored, not used in v1 (D-05).

## Config keys (`estimation_config`)
`estimates_enabled, min_pairs, duplicate_window_min, fresh_window_min, history_half_life_days, min_samples, max_spread_min, outlier_k, daily_limit (8), pilot_daily_limit (60), feedback_daily_limit (30), feedback_grace_min, estimate_ttl_min, max_report_age_hours, future_tolerance_min`.

## Triggers
Recompute after each accepted observation (debounced) and on a schedule every 1–2 minutes.

## Evaluation (pilot)
Pilot observations are ground truth. Report **median absolute error**, 75th/90th percentile error, and **coverage** (share of time a defensible estimate exists), broken down by destination, bus, stop, time band and day type only where sample sizes allow. User feedback is supplementary, never sole truth.

## Testing
Synthetic data generators for: duplicate bursts, missing bus names, sparse data, extreme timestamps, inconsistent stop/destination, weekend vs weekday patterns, no-data (must yield no estimate), staleness (must withdraw).
