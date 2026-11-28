# Catalogue

There is **no real catalogue to provide up front** (D-18). The system learns it.

## Destinations (fixed for MVP)
| slug | name |
|---|---|
| vadakke | Vadakke Stand |
| shakthan | Shakthan Stand |

## Initial stops (admin-editable, no route order)
| slug | name |
|---|---|
| college-front-gate | College Front Gate |
| swapna-stop | Swapna Stop |
| jilla-hospital-stop | Jilla Hospital Stop |

More stops can be added later by an admin or suggested by pilot findings.

## Buses
Production starts with **no seeded buses**. Students may type a name or leave it blank; unknown names are stored as typed. Admins later promote frequent names to the bus list and merge spellings as aliases. Autocomplete uses whatever exists.

## Test data
`supabase/seed/test-catalogue.json` holds clearly fictional buses and timetable patterns for local/staging tests and the synthetic data generator (D-19). Never load it into production.
