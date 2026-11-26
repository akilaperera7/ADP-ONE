# ADP One — Mobile R6: consolidated source and verification gate

## Start here
Extract this complete archive into a NEW short path such as `C:\ADP-R6`. Keep the previous package and browser-local records for rollback. Do not clear browser data. Mobile is the only design target for this phase; existing tablet and desktop code remains untouched.

- `Start-Staging.cmd`: starts the existing isolated portable visual preview (older compiled client plus all prior CSS updates). This is NOT a compilation of the R4–R6 functional changes.
- `Verify-And-Start-Mobile.cmd`: requires a system-installed Node.js 24 LTS, npm and internet access. Copies the source into a new sibling folder, installs the lockfile-pinned dependency set, runs the complete TypeScript typecheck and regression suites, builds, and starts the local development server only if all gates pass. It does not publish or replace the portable preview. The command produces `Mobile-Source-Verification.log` in the extracted package. The Windows execution of this new script has not been tested here.

Use only the disconnected sample workspace in local testing; never provide production credentials or private records. The local development configuration has a placeholder D1 binding, and account secrets are excluded from the new source copy and environment. The portable preview also blocks account APIs and external connections. The local build is not an authenticated staging backend.

## R6 source changes
- Calendar: overlap detection now compares actual daily segments and future weekly recurrence windows, includes overnight events, excludes the event being edited, and treats adjacent boundaries as nonoverlapping. Changing the start date preserves the original day span. The editor rejects invalid ordering, spans beyond the existing 31-day limit, and nonexistent DST times for the first event. No recurrence or migration semantics were changed in production.
- Nutrition: retain the same new-entry UUID when retrying an open form after a failed save; preserve unknown-fiber metadata and unchanged historical quantity descriptions. Existing historical nutrition snapshot calculations remain in place.
- Nutrition API: when a UUID is present in both D1 and Supabase, editing now follows the same Supabase precedence as the merged diary read. Deleting a duplicate is blocked with an explicit conflict instead of silently exposing a hidden legacy row. This is a deliberate protective limitation until both databases can be recovered and reconciled; no duplicate records have been removed. Existing D1-only entries and Supabase-only entries keep their existing write paths. Actual cross-database integration still needs testing with authorized test records.
- Sample workspace: validated session-scoped snapshot restoration for sample food logs, routines, workouts, measurements, goals, tasks, calendar, habits, and study sessions. Previously stored preview workouts are retained as a fallback. No authenticated records are deliberately written to that sample snapshot. Main UI remounts across sample/account identity changes to discard stale open forms. Existing per-account workout and focus recovery mechanisms are untouched.
- Verification: independent regression tests for calendar and nutrition routing, and a single source-build gate for Windows. All previous cumulative edits and artwork remain included.

## Verified in this chat
- TypeScript transpilation (syntax only) succeeded for eight R6 changed modules. This is not a full semantic typecheck.
- New mobile-finalization tests passed: calendar overlaps, adjacent intervals, overnight dates, weekly repeat bounds, DST/timezone handling, invalid inputs and nutrition routing.
- Existing preview-document unit tests passed.
- Portable preview server checks passed: 16 entry assets, matching CSS, disconnected account state, no account writes, blocked service worker and path traversal.
- Node syntax checks passed for the new gate and test scripts.
- ZIP integrity checked after packaging.

## Genuine blockers and remaining release gates
- Network DNS lookup for registry.npmjs.org failed; the pinned packages are not installed in this environment. Full typecheck, build, dependency-requiring test suites, and compiled R4–R6 interaction verification remain outstanding. The Windows gate is intended to resolve this, not a claim that it has already passed.
- Chromium was available but refused to navigate to the loopback preview (`ERR_BLOCKED_BY_ADMINISTRATOR`). No new visual rendering or browser-based interaction tests were completed in this chat. The original R3 screenshots are the latest user-provided browser evidence.
- Figma fidelity, secondary screens, and the complete authenticated functional acceptance matrix are not fully verified. The R6 work is targeted functional hardening, not final visual sign-off.
- The original Vegeta artwork remains in the package. Exact Figma artwork/branding comparison is still pending.
- Production D1 export/restore, full Supabase recovery including Auth, missing live finance/course tables, and cross-database duplicate reconciliation require authorized hosting access and a separately provisioned test backend. No production migration or write was performed.
- Native iPhone widgets and lock-screen delivery are not implemented/verified as native features. Existing web-push and in-app reminder paths require test configuration and a real iPhone.

Do not deploy R6 to production until these release gates pass. No production operation was attempted in this chat.
