# Design system

Direction: clean, light, mobile-first. Pale surfaces, navy/indigo accents, soft tinted cards, rounded corners, subtle shadows, clear sans-serif. Legible outdoors on small Android screens. The mockup (`design/mockup.png`) is the reference; colours below were sampled from it. The agent may refine values by eye but must keep them in **one tokens file** (`web/src/theme/tokens.ts` + Tailwind config).

## Colour tokens
| Token | Hex | Use |
|---|---|---|
| `bg` | `#F1F2FD` | page background |
| `surface` | `#FFFFFF` | cards, sheets |
| `tile` | `#F2F1FE` | destination tiles, soft cards |
| `primary` | `#1A2454` | primary buttons, wordmark, headings |
| `primary-contrast` | `#FFFFFF` | text on primary |
| `accent-blue` | `#4682FD` | Vadakke bar, selection border/pin |
| `accent-purple` | `#AB9CFF` | Shakthan bar |
| `select-bg` | `#D7E3FE` | selected destination cell |
| `cell` | `#EFEFFA` | unselected cell / input surface |
| `soft-button` | `#E6E6FD` | secondary buttons (Add bus, Contact Us) |
| `success` | `#33BD89` | check mark, soon-arriving time |
| `success-text` | `#0F906A` | text/pill on light bg (contrast-safe) |
| `success-bg` | `#E7F6F4` | "Yes" button |
| `danger` | `#EF4444` | "No" icon |
| `danger-bg` | `#FFF7FA` | "No" button |
| `text` | `#262B55` | body text (check contrast ≥ 4.5:1) |
| `muted` | `#6B6F99` | secondary text (check contrast) |
| `admin-navy` | `#18203E` | admin sidebar |

Dark mode: not required for MVP. Do not block it (use tokens only).

## Type
Inter (self-hosted variable font, `@fontsource-variable/inter`), fallback `system-ui, sans-serif`. Scale: tile number 40–44 px bold · screen title 20 px semibold · body 16 px · label/secondary 14 px · footer 13 px. Respect user text scaling.

## Shape, spacing, motion
Radii: cards 16–20 px, buttons/inputs 12–14 px, pills full. Spacing on a 4 px grid. Minimum touch target 44 × 44 px. Subtle shadow `0 4px 16px rgba(26,36,84,.08)`. Motion is short (150–250 ms) and disabled under `prefers-reduced-motion`.

## Components
`Button` (primary / soft / text) · `Tile` · `BusRow` · `Pill` (filter) · `ChoiceCell` (destination) · `Select` (stop) · `Checkbox` · `Sheet` (bottom sheet) · `Modal` · `Chip` · `OfflineChip` · `Skeleton` · `Toast` (rare). Icon-only controls (menu, pencil, back, close) need accessible labels.

## Rules
- Status/selection is never colour-only: pair with an icon, border or weight change.
- Decorative elements must not compete with the arrival numbers.
- Student screens have one primary action each.
- Admin is a separate, denser layout (sidebar on desktop, drawer on mobile) and may reuse the tokens.
