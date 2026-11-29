# Phase 6 — Feedback

Run `/start-phase` for Phase 6 (branch `phase-6-feedback`). Plan first; wait for approval.

## Tasks
1. Page-session snapshot of displayed estimates and a random `session_id`, exactly as `docs/03-architecture.md` §Feedback.
2. Eligibility: `now > arrival_at + grace` (grace from config, O-07), page visible and active; one prompt at a time; Dismiss suppresses for the session; single-send per prompt (D-21: Yes sends `{yes}`, No sends `{no}`, reason chip sends `{no, reason}` and closes); answered ids persisted and never re-asked.
3. `submit-feedback` wired through the outbox with idempotent client UUIDs; feedback stored against the snapshot's `estimate_id`.
4. "Wasn't waiting" is neutral and never counted as "bus did not arrive" in any analytics.
5. Playwright end-to-end tests covering SRS TC-01…TC-16; document any that stay manual.
6. Confirm over-limit shows the normal success screen and that no student screen shows counts or internal terms.

## Acceptance
See "Phase 6" in `docs/07-roadmap.md`.

## Finish
Run `/finish-phase`. Stop.
