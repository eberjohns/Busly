# Phase 7 — Admin dashboard

Prerequisite: admin sign-in decision (O-05).

Run `/start-phase` for Phase 7 (branch `phase-7-admin`). Plan first; wait for approval.

## Tasks
1. `/admin` route group, lazy-loaded so the public bundle excludes it. Supabase Auth sign-in; `admin_users` role check in RLS and functions.
2. Layout per the dashboard panel in `design/mockup.png`: sidebar on desktop, drawer on mobile. Sections: Overview, Reports, Buses, Stops, Analytics, Settings. Use "Updated just now", never "Live".
3. Overview: totals, valid/eligible, flagged/excluded, recent buses, per-destination estimate summary, arrivals-through-the-day chart.
4. Reports: search/filter, detail with status, exclusion reason, source (public/pilot), group membership, optional location.
5. Buses: promote frequent submitted names to canonical buses, merge spellings as aliases, activate/deactivate. Stops: add/edit, optional coordinates.
6. Analytics: volume, time-of-day patterns, coverage, median/percentile error vs pilot ground truth.
7. Settings: edit `estimation_config` keys (including `estimates_enabled`) with validation; every change writes an audit event with before/after.
8. Tests: anonymous and non-admin access denied; admin actions audited.

## Acceptance
See "Phase 7" in `docs/07-roadmap.md`.

## Finish
Run `/finish-phase`. Stop.
