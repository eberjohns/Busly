# Backups — Manual Export (Free Plan)

Supabase's Free Plan does **not** include automatic point-in-time recovery (PITR) or scheduled backups. Until upgraded or automated in Phase 8, back up pilot and public data manually **every few days**.

## Tables to Export
Export these core tables (append-only data and soft identities):
- `observations`
- `feedback`
- `installations`
- `buses` and `bus_aliases` (if edited)

## Primary Method: CSV Export from Supabase Studio
1. Open **Supabase Studio → Table Editor**.
2. Select each table above (`observations`, `feedback`, `installations`, `buses`, `bus_aliases`).
3. Click **Export → Export as CSV** and save into `busly-backup-YYYY-MM-DD/`.

## Alternative: `db dump` (Advanced)
If you prefer a SQL dump, `npx supabase@3.4.0 db dump --data-only -f busly-backup-YYYY-MM-DD.sql` can be used against the linked project. Note that `supabase db dump` requires **Docker** running locally and your **database password**.

## Where to Store Backups
- Store exports in a **private, access-controlled folder** (e.g. the project manager's encrypted local drive or private Google Drive / cloud storage), named `busly-backup-YYYY-MM-DD/`.
- **Never commit** database backups or CSV exports into the Git repository.
