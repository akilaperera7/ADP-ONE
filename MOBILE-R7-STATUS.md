# ADP One Mobile R7 — nutrition reporting and compiled-source QA

Baseline: R6 plus the TypeScript compiler fix. The user's Windows console confirms the R6 dependency install, full type check, regression suite and build succeeded, and the local development server started at http://127.0.0.1:5173/. That evidence applies to R6, not to the new R7 edits.

## Changes
- Nutrition supports Day, 7 days, 30 days and Custom periods. Custom periods are inclusive, limited to 366 days, and use date-only arithmetic unaffected by daylight-saving transitions. The selected end date remains the diary's date; the diary is explicitly labeled with that date. The custom period starts with seven days.
- Macros, micronutrient tiles, nutrient breakdown and fiber-coverage notice now use the same reporting period. Detailed micronutrients display recorded totals and explicitly indicate partial values. The summary shows how many days have food entries, so an unlogged day is not confused with a complete food log. Goals still cover all selected dates.
- Mobile date fields have 44-pixel minimum height and flexible width. The existing design and all production data paths remain otherwise unchanged.
- Food-entry deletion confirmation now prevents automatic dismissal on click and closes only when the delete succeeds; Cancel is disabled while a save/delete is in progress. This does not change the database duplicate-deletion guard from R6.
- Test-Latest-Mobile.cmd targets the compiled-source dev server, port 5173, using a fresh browser profile. It refuses to run if the fitness API reports a configured or authenticated account. It captures mobile routes and exercises finance plus the new Nutrition period and library controls. It does not connect to production. Browser execution is not yet verified.

## Verified in this environment
- Strict TypeScript check of nutrition-period.ts and its transitive model imports.
- TSX syntax check of modified Nutrition component.
- Three independent test files passed: nutrition-period, mobile-finalization, preview-documents.
- Node syntax check of capture script passed.
- Portable preview API isolation and all 16 entry assets passed. The old portable preview does not include R7 logic.

## Apply on Windows
1. Stop the existing source verification server (Ctrl+C). Extract the patch into the original D:\\ADP\\r6 directory, replacing matching files. Do not extract into the generated sibling source-copy directory.
2. Run Verify-And-Start-Mobile.cmd. This creates a new isolated source copy and reuses locally cached dependencies when possible. It runs the complete test suite including the new nutrition-period test, then builds and starts the dev server if successful.
3. Use http://127.0.0.1:5173/ (not 8374). Optional: run Test-Latest-Mobile.cmd with that server open. It writes mobile screenshots and test reports under screenshots/ in the original package.

## Remaining gates
Full R7 typecheck/build and browser interaction tests are unverified here; no new browser screenshots have been taken. Secondary interface fidelity, complete authenticated end-to-end tests, production D1 and full Supabase recovery, and native iPhone widgets/lock-screen notifications remain outstanding. Production remains unchanged. No deployment is authorized by this package.
