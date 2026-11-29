# BUSLY Web

Mobile-first React + Vite + TypeScript PWA for BUSLY.

## Commands

Run all commands inside `web/`:

```bash
npm install
npm run dev          # start local dev server
npm run typecheck    # TypeScript strict check
npm run lint         # ESLint
npm run format:check # Prettier check
npm test             # Vitest unit & component tests
npm run build        # production build to dist/
```

## Dev Scenarios (Mock API)

In development mode, append `?scenario=` to `/` to preview states:

- `?scenario=normal` (default)
- `?scenario=sparse` (one tile has no estimate)
- `?scenario=empty` (no buses yet)
- `?scenario=offline` (cached data marked Offline)
- `?scenario=queued` (submitting a report resolves as queued offline)
- `?scenario=rejected` (submitting a report resolves as rejected)
- `?scenario=feedback` (triggers the arrival feedback prompt)
