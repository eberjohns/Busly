# Backups — Manual Export (Free Plan)

Supabase's Free Plan does **not** include automatic point-in-time recovery (PITR) or scheduled backups. Until upgraded or automated in Phase 8, back up pilot and public data manually **every few days**.

## Tables to Export
Export these core tables (append-only data and soft identities):
- `observations`
- `feedback`
- `installations`
- `buses` and `bus_aliases` (if edited)

## How to Export
1. **CSV from Supabase Studio:** Open **Table Editor** → select each table → **Export** → **Export as CSV**.
2. **Or SQL / `pg_dump`:** Run `npx supabase@3.4.0 db dump --data-only -f busly-backup-YYYY-MM-DD.sql` against the linked project.

## Where to Store Backups
- Store exports in a **private, access-controlled folder** (e.g. the project manager's encrypted local drive or private Google Drive / cloud storage), named `busly-backup-YYYY-MM-DD/`.
- **Never commit** database backups or CSV exports into the Git repository.
