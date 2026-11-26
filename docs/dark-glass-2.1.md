# ADP Dark Glassmorphism 2.1

Implemented in the existing React/Vinext application on 13 November 2026. The 2.1 handoff and earlier complete 2.0 brief were reviewed; 2.1 overrides the earlier light theme, 2×2 metrics, and weight placement.

## Changes
- Dark charcoal/lavender/cyan theme across the existing shell and screens; account-saved Dark, Light, System preference, reactive OS preference listener.
- Four circular Overview and Progress metrics, responsive at 320/375/430px. Existing derivations and chart filters remain authoritative.
- Overview: quote, metrics, nutrition, complete weight history/chart and logging, upcoming items. CSS order corrected; no duplicate weight card.
- Tasks: four live metrics, next-priority task, Today (including overdue), Upcoming, All, Completed and category filters, task editor with Open/In progress/Completed, existing CRUD and rescheduling, undo completion, academic deadlines, collapsible existing habits/to-do and timer. Study progress and original deep links remain available.
- Task streak explicitly uses the existing study-session streak, not invented task completion dates. Deadline priority sorts earliest due first, then priority and creation order; no existing pin/order fields are present.
- Existing calendar, workout, food logging, notifications, authentication, exports and owner-scoped repository retained.

## Data and migration
Supabase: authentication, nutrition_logs and training_plan_imports. D1: workout, body measurements, routines, academic tasks, study schedule/sessions, habits, targets and notifications.
Migration `0012_even_mojo.sql` only adds `academic_tasks.in_progress` (false) and `nutrition_targets.theme` (dark). No rows deleted or renamed. Existing completed flags remain unchanged; older clients may omit the new fields without resetting them. Boolean database decoding includes in_progress.
Supabase counts during audit and pre-release: nutrition_logs 152; training_plan_imports 2. Both tables have RLS enabled. No Supabase writes or policy changes performed.
No direct production D1 query/backup capability or authenticated browser session was available. Production D1 counts and real-user cross-device login were therefore NOT independently verified. Repository tests use isolated SQLite owner fixtures, including reopen, edit, reschedule, delete, reload and owner isolation; production data is not used for tests.

## Verification
PASS: TypeScript `tsc --noEmit`.
PASS: production Vinext build.
PASS: all four existing test files, including 46 data-integrity checks and 13 workout-reliability checks; nutrition mapping/pagination/scoping and Web Push payload tests. Added regression covers theme and task status persistence and isolation, unchanged workout/measurement records, rescheduling and deletion.
PASS: browser sample-mode task create with In progress, completion updates counters, Completed filter, timer priority topic, start, pause, reset, theme Light/System/Dark selection, progress period Week vs 90D changes volume (sample data 19.6t vs 237.8t).
PASS: DOM measurements at 320,375,430 viewport widths for Overview/Progress/Tasks: all four metrics share the same row, no document horizontal overflow. Screenshots use real app inside a fixed-width iframe, not physical iPhone emulation. Desktop checked at 1348px.
PASS: Career weekly 00:00–24:00 overview and existing calendar controls present; Training plans/start/history/cardio present with no nutrition module.
PARTIAL: browser screenshots use clearly labelled existing sample mode. Real signed-in account writes, all calendar drag gestures, every chart tooltip, offline recovery, VoiceOver, device keyboard/safe-area behavior and physical iPhone push delivery were not fully exercised in this session.
BLOCKED: production D1 before/after counts and signed-in two-user browser isolation (no authenticated session). No claim of live push delivery.

## Rollback and run
Pre-change source tagged `pre-dark-glass-2.1`; previous live version was 37. Redeploy that saved version to roll back the application. Leave additive columns in place; dropping them is unnecessary and would lose new preferences/status. Existing schema fields remain compatible with the prior application.
Run: `bash scripts/install-pnpm.sh`, `node --test tests/*.test.mjs`, `node node_modules/typescript/bin/tsc --noEmit`, `bash scripts/build-verified.sh`.
Screenshots and changed source are supplied in the release ZIP. Preview-only responsive harness is excluded from production.
