# Phase 2 — PWA and offline

Run `/start-phase` for Phase 2 (branch `phase-2-pwa-offline`). Plan first; wait for approval.

## Goal
Installable app that keeps working with poor connectivity and never loses or duplicates a report.

## Tasks
1. `vite-plugin-pwa`: manifest (name BUSLY, theme/background from tokens, icons incl. maskable), service worker precaching the app shell, stale-while-revalidate for catalogue and estimates. Mark cached API data `fromCache` and render it as "Offline" (never as fresh).
2. Installation UUID (`crypto.randomUUID()`), persisted in localStorage and mirrored in IndexedDB; reused on every visit.
3. IndexedDB (`idb`) outbox per `docs/03-architecture.md` §Offline outbox: client UUID generated before send/queue, retry with exponential backoff + jitter, flush on start / `online` / visibility / enqueue / Background Sync if available. Drop only on 400. Route both observations and feedback through the outbox.
4. Confirmation screen: "queued" copy only if the item is still in the outbox on navigation.
5. Preferred stop, snapshot, and answered feedback ids persisted across reloads via the storage layer.
5b. Pilot mode (D-20): if the URL has `?pilot=<code>`, store the code locally, remove it from the address bar, and attach it as `pilot_code` to queued observations. No visible UI change. Never log or display the code.
6. "Add to Home Screen" footer link: capture `beforeinstallprompt`, show only when installable and not installed; fallback hint for iOS is optional and must stay one short line.
7. Minimal Cloudflare preview deploy (`web/wrangler.jsonc`, `web/public/_headers`, `docs/deploy.md`) so the PWA can be tested on a phone over HTTPS.
8. Tests: outbox idempotency (same UUID sent twice → one write in MockApi), backoff schedule, reload survival, offline/online transitions. Provide a documented manual test script for real Android devices.

## Acceptance
See "Phase 2" in `docs/07-roadmap.md`.

## Finish
Run `/finish-phase`. Stop.
