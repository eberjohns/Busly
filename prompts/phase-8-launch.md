# Phase 8 — Hardening and public launch

Prerequisite: privacy text (O-06), final name (O-03), real Contact Us channel (O-04). Placeholders may remain only if I say so.

Run `/start-phase` for Phase 8 (branch `phase-8-launch`). Plan first; wait for approval.

## Tasks
1. Security review checklist: RLS audit, function input validation, secret scan, dependency audit, admin hardening; record findings and fixes. Add security headers on Cloudflare via `web/public/_headers` (CSP, HSTS, referrer policy).
2. Backups configured and a restore tested; rollback procedure confirmed in `docs/deploy.md`.
3. Error and health monitoring with no personal data; alerts for failed sync and estimate failures.
4. Privacy and retention pages with approved wording, including the optional location use; Contact Us wired to the real channel.
5. Real-device test matrix and results (current Android Chrome, one older Android, iOS Safari smoke). Performance budget check on throttled mobile.
6. Launch checklist from SRS §13.2 with pass/fail evidence. Confirm production has no test data and `estimates_enabled` is set deliberately.

## Acceptance
See "Phase 8" in `docs/07-roadmap.md`.

## Finish
Run `/finish-phase`. Stop.
