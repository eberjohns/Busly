# Project status

_Last updated by: engineering team · Phase 1_

## Phase tracker
| Phase | Name | Status | PR |
|---|---|---|---|
| 0 | Foundation (kit) | ✅ done (kit v2) | – |
| 1 | Frontend on mock data | ✅ done (ready for PR) | |
| 2 | PWA and offline | ⏳ next | |
| 3 | Supabase ingestion | ⬜ | |
| 4 | Integration, Vercel deploy, pilot launch (collect-only) | ⬜ | |
| 5 | Estimation v1 (after pilot data) | ⬜ | |
| 6 | Feedback | ⬜ | |
| 7 | Admin dashboard | ⬜ | |
| 8 | Hardening and public launch | ⬜ | |

## How to run
```bash
cd web
npm install
npm run dev          # local dev server (MockApi; ?scenario=normal|sparse|empty|offline|queued|rejected|feedback)
npm run typecheck    # TypeScript strict check
npm run lint         # ESLint
npm run format:check # Prettier check
npm test             # Vitest unit & component tests
npm run build        # production build
```

## Open decisions
See `docs/01-decisions.md`. D-15 and D-17 are now Locked. Still open: O-03 name, O-04 contact (placeholder for now), O-05 admin sign-in, O-06 privacy text, O-07 feedback grace, O-08 Supabase setup (assistant guides), O-09 stop coordinates.

## Known issues
_none yet_

## Parking lot (ideas out of current scope)
- "Running late" indicator (needs historical evidence; post-pilot)
- One-tap "confirm this bus" shortcut beyond the edit pencil
- Use stored GPS to suggest the nearest stop (opt-in)
- Learned stop-to-stop travel offsets (Estimation v1.1)
- Additional destinations/colleges
- Published anonymised dataset
