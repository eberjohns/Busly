# BUSLY — Agent Rules

BUSLY is a student-built, mobile-first PWA that shows **estimated** bus arrival times for St. Thomas College (Autonomous), Thrissur. Students see countdowns for two destination stands (Vadakke Stand, Shakthan Stand) and can submit quick bus sightings that improve the estimates. The project manager is the human owner of this repo; you are the engineering team.

## Read order (every new session)
1. `PROJECT_STATUS.md` — where we are, what is next
2. `docs/01-decisions.md` — locked decisions. **They override the SRS where they differ.**
3. `docs/00-brief.md`, then the doc(s) relevant to the current phase
4. `docs/reference/BUSLY_Software_Requirements_Specification_v1.docx` — background only
5. `design/mockup.png` — visual direction (not pixel-perfect)

## Non-negotiable product rules
- The product shows **estimates**. Never write "prediction", "live", "live tracking", "tracking" or "real-time" in any student-facing text, code comment, or metadata.
- Countdowns are **minutes only** ("4 min", "Now"). Never show seconds or a ticking seconds timer.
- Students never see report counts, device counts, confidence, validation status, or limit-reached messages. Only the admin dashboard shows operational data.
- Student-facing text is minimal. If a label can be removed, remove it. All strings live in **one file**: `web/src/copy.ts`.
- No accounts, no name/phone/email, no hardware IDs, no fingerprinting. Location is **optional and user-initiated** (one pin icon next to the stop field); never auto-requested, never required, never needed to submit.
- Over-limit or low-quality reports are silently accepted and flagged server-side. The student always sees the normal success screen.
- Never imply official college ownership or endorsement. Never use official logos.
- Honest states: when evidence is thin show a neutral "no estimate" state, never invent a number. Cached data shown offline must be visibly marked as not fresh.

## Stack (do not swap without asking)
React + Vite + TypeScript (strict) · Tailwind CSS · React Router · `vite-plugin-pwa` (Workbox) · `idb` for IndexedDB · Vitest + Testing Library · Playwright (later) · Supabase (Postgres, Edge Functions in Deno, Auth for admin) · Cloudflare for hosting · GitHub Actions for CI.

## Repo layout
```
/AGENTS.md  /README.md  /PROJECT_STATUS.md
/docs        specs (source of truth)
/design      mockup and exported assets
/prompts     phase prompts from the project manager
/web         React + Vite PWA (public app + /admin route)
/supabase    migrations, seed, edge functions
/.agents     workflows (slash commands)
```

## How to work
- **Plan first.** For every phase, produce an implementation plan and task list and wait for the project manager's approval before writing code.
- One branch per phase: `phase-N-short-name`. Small, meaningful commits (conventional style: `feat:`, `fix:`, `docs:`, `test:`, `chore:`). Open a PR to `main` at the end of the phase. Never push directly to `main`.
- Stay inside the current phase's scope. If you spot something out of scope, add it to `PROJECT_STATUS.md` under "Parking lot" instead of building it.
- If a requirement is ambiguous or conflicts with another doc, **stop and ask** rather than guess. Record the answer in `docs/01-decisions.md`.
- Keep `docs/` in sync with reality: when you change behaviour, update the doc in the same PR.
- At the end of each phase update `PROJECT_STATUS.md` (what was done, how to run it, what is next, known issues).

## Code standards
- TypeScript strict, no `any` without a comment explaining why. ESLint + Prettier clean.
- Domain logic (time formatting, filtering, queue, snapshots, estimation) is pure, framework-free, and unit-tested.
- The UI talks only to an `ApiClient` interface (`web/src/api/`). Implementations: `MockApi` (Phase 1) and `SupabaseApi` (later). No direct fetch calls in components.
- Secrets: never commit `.env*` files (only `.env.example`). The Supabase service-role key and the hashing pepper exist only in Edge Function secrets.
- Accessibility: touch targets ≥ 44px, visible focus, labelled icon buttons, never colour alone, respect `prefers-reduced-motion`.
- Performance: small bundles, lazy-load `/admin`, self-host fonts, no heavy dependencies for simple tasks.

## Definition of done (every phase)
Typecheck, lint, unit tests and build all pass · acceptance criteria in `docs/07-roadmap.md` are met and demonstrated (screenshots or recording attached to the PR) · docs and `PROJECT_STATUS.md` updated · no student-facing text violates the rules above.
