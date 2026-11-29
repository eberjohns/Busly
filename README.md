# BUSLY

Student-built, mobile-first PWA that shows **estimated** bus arrivals near St. Thomas College (Autonomous), Thrissur, improved by quick student sightings.

> Status: Phase 0 complete (specs and project kit). See `PROJECT_STATUS.md`.

## Start here
| File | Purpose |
|---|---|
| `AGENTS.md` | Rules every AI agent must follow in this repo |
| `PROJECT_STATUS.md` | Current phase, how to run, next steps |
| `docs/01-decisions.md` | Locked / proposed / open decisions (overrides the SRS) |
| `docs/00-brief.md` … `07-roadmap.md` | Brief, product spec, architecture, data model, estimation, design system, roadmap |
| `docs/catalogue.md` | Initial stops; buses are learned from reports |
| `design/mockup.png` | Visual reference |
| `prompts/` | Kickoff prompt plus one prompt per phase (1–8) |
| `supabase/seed/test-catalogue.json` | Fictional test buses and patterns (never for production) |
| `.agents/workflows/` | `/start-phase` and `/finish-phase` slash commands |

## Stack
React + Vite + TypeScript PWA · Tailwind · Supabase (Postgres + Edge Functions) · Cloudflare · GitHub Actions.

## Working agreement
One branch and one pull request per phase; plan before code; docs updated with every change.
