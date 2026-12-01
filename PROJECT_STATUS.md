# Project status

_Last updated by: engineering team · Phase 4_

## Phase tracker
| Phase | Name | Status | PR |
|---|---|---|---|
| 0 | Foundation (kit) | ✅ done (kit v2) | – |
| 1 | Frontend on mock data | ✅ done | #1 |
| 2 | PWA and offline | ✅ done | #2 |
| 3 | Supabase ingestion | ✅ done | #3 |
| 4 | Integration, Cloudflare deploy, pilot launch (collect-only) | 🔍 in review | #4 |
| 5 | Estimation v1 (after pilot data) | ⏳ next | |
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
npm run preview      # preview production build locally
```

## Open decisions
See `docs/01-decisions.md`. D-15, D-16, D-17, D-21, and D-22 are Locked. Still open: O-03 name, O-04 contact (placeholder for now), O-05 admin sign-in, O-06 privacy text, O-07 feedback grace, O-08 Supabase setup (assistant guides), O-09 stop coordinates.

## Known issues
_none yet_ (Production Lighthouse mobile on Home: Performance 99, Accessibility 100, Best Practices 96, SEO 100.)

## Parking lot (ideas out of current scope)
- Revert pilot noindex (`web/public/robots.txt` `Disallow: /` and `X-Robots-Tag: noindex` in `web/public/_headers`) at public launch (Phase 8)
- Abuse via rotating installation ids
- "Running late" indicator (needs historical evidence; post-pilot)
- One-tap "confirm this bus" shortcut beyond the edit pencil
- Use stored GPS to suggest the nearest stop (opt-in)
- Learned stop-to-stop travel offsets (Estimation v1.1)
- Additional destinations/colleges
- Published anonymised dataset
