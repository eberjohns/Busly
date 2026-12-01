# BUSLY — Pilot Kit & Interim Data Inspection

> **Keep private during Phase 4:** Do **not** share the pilot link or the public URL (`https://busly-web.chembenzz4-ed9.workers.dev`) widely until Estimation v1 is enabled in Phase 5. Search indexing is blocked (`robots.txt` `Disallow: /` and `X-Robots-Tag: noindex`) — revert at public launch (Phase 8).

## 1. Private Pilot Link & Code Rotation
- **Pilot link format:** `https://busly-web.chembenzz4-ed9.workers.dev/?pilot=<code>` (for staging preview: `https://<branch>-busly-web.chembenzz4-ed9.workers.dev/?pilot=<code>`).
- **One-time setup:** Each pilot member opens the link **once** in their phone browser (and installs to Home Screen if desired). The app stores the code locally and strips `?pilot=` from the address bar. All their reports are tagged `source = 'pilot'` server-side with no visible UI change.
- **Semi-secret handling:** Treat the pilot code as semi-secret — share only in the pilot group chat, never commit it to git.
- **Rotating the pilot code:** Update the `PILOT_CODE` secret in Supabase (`npx supabase@3.4.0 secrets set PILOT_CODE=<new-code>`). Existing `source = 'pilot'` rows in `observations` stay tagged; new reports using the old code are stored as `source = 'public'`.

## 2. One-Page Observation Protocol
- **When to submit:** Submit whenever you **see a bus arrive at or pass** a stop near St. Thomas College, or when you board one.
- **Bus Name (optional):** Type the bus name if you can read it clearly (e.g. `KLM Travels`). If you can't read it, leave it **blank** (do not guess).
- **Destination (required):** Select **Vadakke Stand** or **Shakthan Stand**.
- **Seen at:** Select the stop where you saw the bus (`College Front Gate`, `Swapna Stop`, or `Jilla Hospital Stop`). Optionally tap the pin icon once to attach rounded GPS accuracy.
- **I'm already on the bus:** Check this only if you are riding the bus right now.
- **Timing:** Tap **Submit** right when you see the bus (the form captures the current time automatically).

## 3. First-Days Data-Quality Checklist
- [ ] Verify pilot reports land in `observations` with `source = 'pilot'` and `eligible = true`.
- [ ] Check for unexpected `exclusion_reason` values (`future_time`, `stale`, `unknown_stop`, `over_daily_limit`).
- [ ] Review distinct `submitted_bus_name` spellings to prepare canonical names & aliases for Phase 5.
- [ ] **Export backups every few days** per `docs/backup.md` (free plan has no automatic PITR).

## 4. Phone Smoke Test Script (Staging Preview, then Production)
Run on a real Android phone (Chrome):
1. **Staging preview first:** Open `https://<branch>-busly-web.chembenzz4-ed9.workers.dev/?pilot=<staging-pilot-code>`. Confirm `?pilot=` disappears from the URL, tiles show `"—"`, and list shows `"No buses yet"`. In DevTools (or remote inspect), confirm **zero `get-estimates` requests** in the Network tab.
2. **Submit online:** Tap **College Front Gate** in the stop picker → **Add bus** → select **Vadakke Stand** → **Submit**. Confirm `"Submitted!"` / `"Thanks, your report is in."` and verify a new row in staging `observations` with `source = 'pilot'`.
3. **Offline Background Sync:** Enable Airplane Mode, submit another sighting (`"Will send when you're online."`), close the browser, disable Airplane Mode, and confirm the sighting arrives **once** in staging `observations` (no duplicate on reload).
4. **Production after merge:** Repeat steps 1–3 on `https://busly-web.chembenzz4-ed9.workers.dev/?pilot=<prod-pilot-code>` and record results in the PR.

## 5. Interim SQL Queries (Supabase Studio → SQL Editor)
```sql
-- Recent 25 observations (pilot vs public, eligibility)
select
  received_at_server at time zone 'Asia/Kolkata' as received_ist,
  source,
  eligible,
  exclusion_reason,
  submitted_bus_name,
  already_on_bus,
  d.slug as destination,
  s.slug as stop
from public.observations o
join public.destinations d on d.id = o.destination_id
left join public.stops s on s.id = o.stop_id
order by received_at_server desc
limit 25;

-- Daily summary by source and eligibility
select
  (received_at_server at time zone 'Asia/Kolkata')::date as ist_date,
  source,
  eligible,
  coalesce(exclusion_reason, 'none') as exclusion_reason,
  count(*) as reports
from public.observations
group by 1, 2, 3, 4
order by 1 desc, 2, 3 desc;

-- Distinct submitted bus names (for Phase 5 catalogue promotion)
select
  submitted_bus_name,
  count(*) as sightings
from public.observations
where submitted_bus_name is not null
group by 1
order by 2 desc;
```
