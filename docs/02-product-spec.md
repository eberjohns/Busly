# Product spec — screens, states, copy

Visual reference: `design/mockup.png`. Where this doc and the mockup differ, **this doc wins**. All strings live in `web/src/copy.ts`.

## Routes
| Route | Screen |
|---|---|
| `/` | Home |
| `/add` | Add bus |
| `/edit/:estimateId` | Add form prefilled from a row (D-15) |
| `/done` | Confirmation (state passed via router state) |
| `/team` | Meet the Team |
| `/privacy` | Privacy (short, placeholder text until O-06) |
| `/admin/*` | Admin (Phase 7, lazy-loaded) |

## First load: stop picker
Bottom sheet over Home on first visit only. Title "Where do you board?". One tap on a stop (list from catalogue) selects and saves it locally and closes the sheet. No confirm button. The saved stop can be changed from the menu icon. Home data is for this stop (D-02).

## Home `/`
Top bar: BUSLY wordmark left, menu icon right (menu: change stop, Meet the team, Privacy).

1. **Two tiles**: Vadakke Stand and Shakthan Stand, each with the next estimate as "4 min" / "Now". Coloured underline bar under the number (blue / purple) as in the mockup. No seconds.
2. **Upcoming buses** heading, with filter pills **to the right of the heading**: All · Vadakke · Shakthan.
3. **List**: 3 rows initially, ordered by arrival. Row = bus name (or "Unknown bus"), destination line, time on the right, pencil icon. A "More" control expands to the full list; "Less" collapses.
4. **Add bus** button (prominent).
5. **Footer**: "Meet the team" and "Add to Home Screen" (shown only when installable and not already installed).

Target: no scrolling on a typical phone at default text size. Accessibility text scaling may scroll; that is acceptable.

### Home states
| State | Behaviour |
|---|---|
| Loading | Skeleton tiles and rows. |
| Normal | As above. |
| Tile has no defensible estimate | Tile shows "—" and no underline bar. No explanatory paragraph. |
| List empty (all or filtered) | Single line "No buses yet". |
| Offline with cached data | Values dimmed and a small "Offline" chip near the top. Never styled as fresh. |
| Offline, nothing cached | Tiles "—", list "No buses yet", "Offline" chip. |
| Estimate expired | Row/tile disappears or recalculates on next refresh; never shows negative or stale countdown. |

Refresh: on load, on window focus/visibility, and every ~60 s while visible. Countdown re-renders every ~30 s from stored `arrival_at` (adjusted by server-clock offset).

## Add `/add` and Edit `/edit/:estimateId`
Header: back arrow + "Add Bus" (or "Edit Bus" when prefilled).
Fields, top to bottom:
1. Read-only captured time chip at the top (small, e.g. "08:12 AM"). No label text. The time is captured when the form opens and refreshed at submit; the user cannot edit it.
2. **Bus Name** (optional) — text input with autocomplete from the bus catalogue (no hint text about suggestions). Placeholder "e.g. KLM Travels". May be blank.
3. **Destination** — two large cells: Vadakke Stand, Shakthan Stand. One must be selected; selected cell uses blue tint + border + filled pin icon (not colour alone).
4. **Seen at** — selector opening a list of stops, prefilled with the preferred stop (D-04, D-17), with a small pin icon button on its right (accessible label "Use my location"). Tapping it requests location once (D-08); success shows a check on the icon; failure shows nothing. Selecting a stop is always sufficient.
5. **I'm already on the bus** — checkbox.
6. **Submit** (or **Update** in edit mode). Disabled until a destination is chosen.

No helper paragraphs. In edit mode, bus/destination/stop are prefilled from the row.

## Confirmation `/done`
| Case | Content |
|---|---|
| Sent | Green check, "Submitted!", "Thanks, your report is in.", **Done** |
| Queued offline | Neutral check/cloud mark, "Submitted!", "Will send when you're online.", **Done** |
| Over daily limit | Identical to "Sent" (D-06). |
| Rejected (malformed / server error that will not retry) | "Couldn't submit", "Please try again.", **Try again** |

## Feedback prompt (modal / bottom sheet)
Shown over the current page. Content: title "Did this bus arrive?", subtitle "KLM Travels · Vadakke Stand", close (X), **Yes** / **No** large buttons, then "Something incorrect?" with four chips: Wrong timing · Wrong destination · Didn't stop · Wasn't waiting. A **Dismiss** link at the bottom. Single-send per prompt (D-21): choosing **Yes** sends `{yes}`, choosing **No** sends `{no}`, and choosing a reason chip sends `{no, reason}`; each closes the prompt and marks that estimate answered. Only one prompt at a time. Rules in `docs/03-architecture.md` §Feedback.

## Meet the Team `/team`
Bus icon, **BUSLY**, tagline "Smarter Bus Info. Together.", line "A student initiative to make college commute easier.", one transparency line (D-09), **Contact Us** button (placeholder target until O-04), footer "B.Tech CSE Batch '27". Link to Privacy.

## Copy deck (initial; edit in `copy.ts` only)
```
appName: BUSLY
upcoming: Upcoming buses
filters: All | Vadakke | Shakthan
unknownBus: Unknown bus
now: Now            minutes: {n} min
noEstimate: —       emptyList: No buses yet     offline: Offline
addBus: Add bus    meetTeam: Meet the team      addToHome: Add to Home Screen
stopPickerTitle: Where do you board?
addTitle: Add Bus   editTitle: Edit Bus
busName: Bus Name (optional)    busNamePlaceholder: e.g. KLM Travels
seenAt: Seen at     alreadyOnBus: I'm already on the bus
submit: Submit      update: Update
sentTitle: Submitted!   sentBody: Thanks, your report is in.
queuedBody: Will send when you're online.
failTitle: Couldn't submit   failBody: Please try again.   retry: Try again   done: Done
fbTitle: Did this bus arrive?   yes: Yes   no: No
fbIncorrect: Something incorrect?
reasons: Wrong timing | Wrong destination | Didn't stop | Wasn't waiting
dismiss: Dismiss
teamTitle: Meet the Team   tagline: Smarter Bus Info. Together.
teamLine: A student initiative to make college commute easier.
teamTransparency: Student reports help keep this accurate. We don't collect names or contact details.
contactUs: Contact Us    batch: B.Tech CSE Batch '27
```

## Mockup deltas the build must apply
1. Tiles show minutes ("4 min"), not mm:ss.
2. Add/Edit show the read-only captured time.
3. Stop field labelled "Seen at"; first-load picker added.
4. Add the missing states above (offline queued, rejected, no estimate, empty, offline cached).
5. No "Live" badge anywhere (admin uses "Updated just now").
6. Status is never colour-only (icons/text accompany green/red).
7. The mockup's "New Bus / Unknown Bus" screen is not built; an unnamed bus is just a blank Bus Name.
