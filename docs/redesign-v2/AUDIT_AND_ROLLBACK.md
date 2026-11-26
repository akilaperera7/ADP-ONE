# Phase 0 audit — 23 November 2026

Baseline: ADP One version 41; commit bb7aa010da8cebf4b022d52bffbf2293b9f8b79a.
Site: appgprj_6ac6778749348191ae3d2e334dad08bb. Public audience, authenticated private records.
Rollback version: appgprj_6ac6778749348191ae3d2e334dad08bb~appgver_64d226f186648191891910bf4588e052.

## Actual architecture
Vinext/React 19, Cloudflare Worker + D1 DB binding. Supabase project lhzexsvndgondbcwljom supplies auth and nutrition/import records. Server validates Supabase access tokens through /auth/v1/user; refresh/access cookies are HttpOnly, Secure, SameSite=Lax. Mutations check origin and validate payloads. D1 data is scoped by authenticated owner_id. Existing tests exercise cross-account rejection and concurrent workout changes.

Supabase public tables: nutrition_logs (171 snapshot rows), training_plan_imports (2). Both RLS enabled with authenticated ownership predicates; update checks preserve ownership. Security advisor warns leaked-password protection is disabled. No Supabase Edge Functions. D1 has 27 application tables, including normalized workout data, foods/recipes, measurements, tasks/habits, study events/sessions, preferences and push deliveries.

Existing routes: Home, Academics, Financials (placeholder only), Training, Calendar, legacy career calendar, tasks/focus/progress/habits, nutrition/food/recipe dialogs, workout session, training manager/history, body/training progress, Settings, Notifications. Existing calendar editor supports recurrence and event deep links. Existing PWA service worker, Web Push encryption, VAPID environment entries, durable delivery ledger, scheduler endpoint and receipt/preferences tables. No native iOS/Capacitor project or Apple signing files found.

## Backup and rollback
Captured readable snapshots of all 27 D1 tables, Supabase application rows/policies, and complete Git bundle. Saved privately as ADP_One_Pre_Redesign_Backup_v41.zip (libfile_12af9c0360ac8191b9949c597a7bc482). These are logical snapshots captured over multiple requests, not an atomic managed database backup; no writes were performed during capture by this agent. Auth users/passwords, managed secrets, storage objects and provider configuration are NOT covered. SQLite restore rehearsal succeeded for all 27 captured tables / 530 rows through migrations 0000–0015, with original row counts and no foreign-key violations. This does not prove provider/Auth disaster recovery.

Before production: finish local regression/visual QA; verify authenticated behavior against an isolated database; approve icon family. Keep version 41 available. Roll back frontend by redeploying the exact saved version above, preserving environment and DB binding. Additive schema changes must leave old tables/columns intact so version 41 remains compatible. Never roll back by deleting current user rows. For data corruption, stop writers and restore a provider snapshot or reconcile the logical snapshots under an explicit recovery plan; do not overwrite newer records blindly.

## Migration map
- Shared shell/tokens/logo/nav and existing page components: presentation-only, retain record IDs.
- Calendar: reuse existing editor and 24-hour layout; remove compressed mobile hour sizing.
- Reminders: extend existing D1 preferences/receipts and scheduler; do not create competing Supabase notification tables.
- Financials: no existing collection in ADP One. Any manual ledger must be additive; separate Flow Finance site is not implicitly migrated.
- Native notifications: physical iPhone + macOS/Xcode + Apple signing/APNs access unavailable; native delivery cannot be marked verified.

Baseline verification: all four existing test files passed (data isolation/persistence, nutrition mapping, reminders/DST/Web Push payloads, workout recovery). This does not prove live/device delivery or complete visual acceptance.
