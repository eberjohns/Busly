# Phase 1 — Frontend on mock data

Run `/start-phase` for Phase 1 (branch `phase-1-frontend`). Produce the plan and wait for my approval, then build.

## Goal
A polished, mobile-first React app that implements every screen and state in `docs/02-product-spec.md`, running entirely on a mock API, styled per `docs/06-design-system.md` and `design/mockup.png`.

## Tasks
1. Scaffold `web/`: Vite + React + TypeScript (strict), Tailwind, React Router, ESLint, Prettier, Vitest + Testing Library. Add `web/README.md` with run/build/test commands, and fill "How to run" in `PROJECT_STATUS.md`.
2. Add tokens (`theme/tokens.ts` + Tailwind config), self-hosted Inter, and a single `copy.ts` containing the copy deck from the spec.
3. Define `ApiClient` (getCatalogue, getEstimates, submitObservation, submitFeedback) and types matching `docs/03-architecture.md`. Implement `MockApi` with scenarios selected by `?scenario=normal|sparse|empty|offline` (dev only) and realistic latency.
4. Pure domain modules with unit tests: minutes formatting ("4 min" / "Now", rounding, server-clock offset), list filtering, row ordering and expiry, snapshot eligibility for feedback.
5. Build components and screens: Home (tiles, filter pills right of the heading, 3-row list with expand, Add bus, footer), first-load stop picker, Add/Edit (read-only captured time, optional Bus Name with autocomplete from catalogue, destination cells, "Seen at" selector, checkbox, Submit/Update), Confirmation (sent / queued / rejected), Feedback modal (Yes/No, four reasons, Dismiss, one at a time), Meet the Team, Privacy placeholder, header menu.
6. All states: loading skeletons, normal, tile no-estimate ("—"), empty list, offline-with-cache chip, expired items removed.
7. In Add/Edit, add the small pin icon beside "Seen at" (D-08): in the mock it simulates a one-time location request (success → check on the icon, failure → nothing visible). Over-limit never appears in the UI. No counts, confidence or "live" anywhere.
8. Add GitHub Actions CI (`.github/workflows/ci.yml`): install, typecheck, lint, test, build for `web/`.

## Constraints
No backend calls, no real IndexedDB outbox yet (Phase 2), no service worker yet. Keep dependencies lean. Follow `AGENTS.md`.

## Acceptance
See "Phase 1" in `docs/07-roadmap.md`. Attach screenshots of each screen/state at 360×640 and 390×844, and the Lighthouse mobile scores for Home.

## Finish
Run `/finish-phase`. Open the PR. Stop.
