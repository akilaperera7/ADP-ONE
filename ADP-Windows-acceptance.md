# ADP One Windows staging acceptance

## Decision

Local visual inspection is available. Production release is blocked. The current Figma master exposes 127 top-level frames, including drafts, variants and simulated interactions. The companion inventory lists them separately. Metadata inspection does not establish that every secondary screen, dialog, chart and navigation control matches the rendered app. None has a completed screenshot comparison in this checkpoint.

| Requirement or module | Status | Evidence and remaining work |
|---|---|---|
| Editable source, lockfiles, prebuilt assets and secret-free template | Implemented and tested | Archive contents verified. Windows native development dependencies install from the lockfile. |
| Loopback-only preview | Implemented and tested | Node server served the genuine entry HTML and 15 referenced assets. Disconnected fitness response, protected finance API and blocked service worker verified over HTTP. |
| Windows startup and screen capture | Implemented but visually unverified | Batch launcher and Edge/Chrome capture script included. Node syntax checked. Windows execution and image review pending. |
| Home | Implemented but visually unverified | Greeting, daily habits, agenda, navigation, nutrition and weight surfaces exist. Inspect card hierarchy and widget interactions on all three viewports. |
| Academics and course details | Partially implemented | Course tabs, topics, notes, resources and tasks exist. Compare focus timer, task/exam editors, detail charts and responsive dialogs. |
| Financials | Partially implemented | Added a distinct transaction deletion confirmation with actual account, date, category and amount, cancel and revision-aware save. Validate form states, transfer destinations, debt calculations and real authenticated edits in staging. |
| Training and workouts | Partially implemented | Existing workout journal and full-body Vegeta asset preserved. Unit checks cover active-session reliability. Match set editor, plan, rest, cardio, muscle selection and finish states. |
| Calendar | Partially implemented | Existing day/week/month interfaces and 24-hour grid retained. Test edit/resize/recurrence, date pickers and midnight boundaries in browser. |
| Nutrition | Partially implemented | Existing library, recipes, logging and micronutrient screens retained. Compare custom periods, precision, ingredient forms and long content. Existing merge/dedup code untouched. |
| Tasks and Habits | Partially implemented | Existing daily progress, consistency and tracker interactions. Compare each task and habit editor and history state. |
| Settings and notifications | Partially implemented | Preference routes and notification controls available. Authenticated delivery, permission flows, dismiss/snooze and physical iPhone tests pending. |
| Desktop/tablet | Partially implemented | Sidebar and selected two-column layouts implemented. Every responsive secondary layout still needs comparison. |
| Regression suite and optimized build | Implemented and tested | All five existing test files passed; compilation succeeded. The suites do not drive all dialogs. |
| Authenticated staging data integration | Blocked | The local visual starter deliberately has no account backend. Authenticated integration acceptance requires a separate authorized test backend. |
| Captured Figma comparisons at 390×844, 1024×900 and 1440×900 | Not implemented | Capture utility and manual instructions supplied; no PNGs claimed. |
| Live D1 binding discovery | Implemented and tested | Sites live database overview resolved DB with 27 tables and zero omitted identifiers. |
| Transactionally consistent D1 export and verified restoration | Blocked | No full export/restore operation is exposed by the connected Sites tools. |
| Production publication | Not implemented | Staging only. |

## D1 access and recovery

The deployed ADP One Site exposes binding DB through the ChatGPT Sites live database viewer. The returned metadata does not disclose a Cloudflare account ID, Worker ownership, or whether a personal Cloudflare account has delegated access. Treat Sites as the verified access path. A personal Wrangler login is not a prerequisite for the viewer and is not evidence of access to this database.

The read-only Sites overview returned academic_tasks, calendar_import_receipts, exercises, foods, habit_logs, meal_entries, measurements, nutrition_targets, profile_import_receipts, profiles, push_deliveries, push_subscriptions, recipe_ingredients, recipes, reminder_health, reminder_preferences, reminder_receipts, routine_days, routine_exercises, routines, study_events, study_sessions, todos, training_import_receipts, workout_exercises, workout_sets and workouts. finance_documents and course_documents are absent. Do not enable production writes from staging against those routes before resolving that discrepancy.

For supported inspection, use Site Settings → database viewer or the Sites overview and paginated row reader. The reader can omit or truncate values, and pages can span different points in time. Row copies are not a complete database backup. Neither SQL export, point-in-time recovery nor restore is exposed by these two operations. A provider-managed full export and recovery mechanism has not been verified.

Ask the Sites administrator/support to confirm resource ownership and identify the supported complete D1 snapshot/export and point-in-time recovery process for ADP One, project appgprj_6ac6778749348191ae3d2e334dad08bb, binding DB. Request an export timestamp, schema, indexes, row counts and a private delivery path. Restore only into a disposable environment and verify integrity, foreign keys, owner-scoped counts and application reads before relying on it. No replacement production database is needed.

Source code and the local visual package exclude the earlier Supabase export, D1 records, deployment credentials, local recovery journals and active browser timers. Existing checked-in import definitions and preview fixtures remain in the editable source.

### Unattended verification (recovery infrastructure)

For an internet-enabled CI runner or private developer machine with Node 24, npm and Chrome/Chromium installed, run `node scripts/mobile-source-gate.mjs --ci`. This invokes the existing frozen-lockfile, TypeScript, regression, build and 390 × 844 capture steps, uses a disconnected localhost preview, saves `mobile-gate-evidence.json` in the isolated source copy, and shuts down the server after capture or failure. Set `ADP_BROWSER` to the browser executable if automatic detection fails. The evidence includes Git HEAD, dirty-tree status and a SHA-256 fingerprint of the copied input files; the screenshot script produces its normal reports. This does not publish any site or authenticate with Supabase. The legacy interactive launcher remains available. No automatic hosted release or device testing is performed.
