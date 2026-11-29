# Decisions log

Status: **Locked** (follow it), **Proposed** (follow it unless the project manager objects), **Open** (ask before building anything that depends on it).
This file **overrides the SRS** where they differ. Add new decisions here with the next ID.

## Locked

| ID | Decision |
|---|---|
| D-01 | Working name **BUSLY**. Keep it in a single constant so renaming is trivial. |
| D-02 | **Estimate semantics.** The home screen is for the student's selected **stop** (default: College Front Gate). A countdown means "this bus is estimated to reach that stop". Destination (Vadakke / Shakthan) is the bus's label; buses run one way. |
| D-03 | **Minutes only.** Show "4 min"; under one minute show "Now". No seconds, no ticking timer. Re-render about every 30 s from a stored arrival time. Tiles and list rows use the same format. |
| D-04 | **Two stop concepts.** *Preferred stop* = saved on first load, drives the home screen and prefills forms. *Observation stop* = where the bus was seen, set per report. Changing it in a report never overwrites the preferred stop. |
| D-05 | **"I'm already on the bus"** is stored as a separate flag. It never subtracts or adds time. It may influence estimates only after a specific tested rule exists (not in MVP). |
| D-06 | **Daily limit.** 8 submissions per installation per IST calendar day, counted by **server-received** time, edits included. Extras are retained, flagged `ineligible`, and the student sees a normal success screen. |
| D-07 | **Estimates are computed on the server.** The device caches the latest response and runs the minute-level countdown locally. |
| D-08 | **Location is optional and user-initiated.** A small pin icon beside the "Seen at" field asks for location only when tapped. If granted, rounded coordinates (4 decimals) and accuracy are stored on the report; if denied/unavailable, nothing happens and no error is shown. Stop selection stays manual and is always enough to submit. The privacy page must mention this. |
| D-09 | **Transparency lives on the Team page** (one short line: student reports help keep it accurate; no personal data collected) plus a Privacy page. Not on the main screens. |
| D-10 | Supabase for backend (Postgres + Edge Functions + admin Auth). Frontend is a static React/Vite PWA. |
| D-11 | Keep all data (no purge) for trend analysis; retention policy is published before public launch. Installation ids are stored only as HMAC hashes. |
| D-12 | **Pilot data.** Submissions carrying a valid pilot code are stored with `source = 'pilot'`, treated as trusted ground truth for evaluation and weighted higher in estimation. |
| D-13 | **No public counts.** No report counts, "x people reported", confidence labels or validation jargon on student screens. |
| D-14 | **Offline.** Reports and feedback go to an IndexedDB outbox, retry with backoff, and are idempotent via client UUID. The confirmation screen distinguishes "sent" from "will send when online" in one short line. Offline cached data is visibly marked. |
| D-15 | **Row edit button = prefilled sighting.** Tapping the pencil on an Upcoming row opens the Add form prefilled from that row (bus, destination, stop). Submitting creates a **new sighting** linked to the row (`from_estimate_id`); the original is never overwritten. This doubles as the one-tap "I saw it too" flow. It replaces the SRS "revision" model, so no `observation_revisions` table is needed. |
| D-16 | **Hosting: Cloudflare for the frontend** (Workers static assets or Pages, whichever Cloudflare's current docs recommend; record the choice in `docs/deploy.md`). Git-connected builds, preview URL per branch/PR, production from `main`. Vercel is not used. |
| D-17 | **Form label for the stop field** is "Seen at" (the mockup says "Boarding Stop", which blurs D-04). First-load picker label is "Where do you board?". |
| D-18 | **No predefined route data.** Route order and inter-stop travel times are not collected from users and not seeded. Stops are a simple admin-editable list (initial: College Front Gate, Swapna Stop, Jilla Hospital Stop). The bus catalogue starts empty/small and grows from reports; unknown names are stored as typed and merged into aliases later by an admin. Travel offsets between stops, if ever used, are **learned from data**. |
| D-19 | **Test data is fictional and isolated.** `supabase/seed/test-catalogue.json` (clearly marked TEST) is for local/staging only and is never loaded into production. |
| D-20 | **Pilot runs on the real hosted system.** Pilot members open a private link `/?pilot=<code>` once; the code is stored locally and sent with their reports so they are tagged `source='pilot'` (D-12). No visible UI difference. The first pilot phase is **collect-only**: estimates stay hidden ("—") until Estimation v1 is calibrated on real data. |
| D-21 | **Feedback = exactly one send per prompt.** Yes sends `{yes}`; No sends `{no}`; a reason chip sends `{no, reason}`. Each closes the prompt and marks that estimate answered (persisted across reloads once storage exists). |
| D-22 | **Performance is measured on the production build only** (`npm run build && npm run preview`, or the deployed preview URL), never the dev server. Lighthouse mobile, Home screen. Targets: Performance >= 90, Accessibility >= 90; initial JS <= 150 KB gzipped (placeholder budget). |

## Open (need an answer)

| ID | Question | Needed by |
|---|---|---|
| O-01 | _(resolved by D-18/D-19)_ real bus list not needed up front; grows from reports | – |
| O-02 | _(resolved by D-18)_ no route order collected | – |
| O-03 | Final product name | before launch |
| O-04 | Contact method for "Contact Us" — **placeholder for now** | before public launch |
| O-05 | Admin sign-in method and who gets admin accounts | Phase 7 |
| O-06 | Privacy notice and retention wording | before launch |
| O-07 | Feedback grace period (starts as a config value, calibrated in pilot) | Phase 6 |
| O-08 | Supabase project, region and quotas — assistant guides the setup | Phase 3 |
| O-09 | Which stops get coordinates, if any (optional; GPS data is stored regardless) | after pilot |
