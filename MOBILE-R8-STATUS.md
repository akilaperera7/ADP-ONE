# ADP One — Mobile R8

## R7 evidence supplied by user
- 8/8 checks passed: create accounts, create expense, edit expense, cancel deletion, confirm deletion, custom nutrition period, selected-period nutrient details, food and recipe tabs.
- 28/28 capture-report entries succeeded. Five financial-dialog captures plus one custom-nutrition capture bring the uploaded total to 34 PNG images. One full workout-history capture was truncated. No horizontal overflow was reported in route metrics. This is disconnected browser testing, not authenticated database testing.

## R8 changes
- Manual study sessions use the configured workspace timezone rather than the device timezone. DST gaps, invalid dates, invalid durations and future end times are rejected. Repeated autumn times use the first occurrence, as in calendar scheduling.
- Steps shortcut opens the actual numeric step logger; detailed step checklist cannot overwrite the count with a binary completion toggle. Other checklist habits retain existing behavior.
- Task filters now distinguish completed records, active date-based views and all tasks; task checkbox exposes accessible checked state, and completion clears the in-progress flag.
- Calendar preview copy clarifies that changes stay in the browser tab.
- Mobile browser test script includes task creation/completion/reopening, numeric step logging, and calendar event creation/agenda verification. It still uses the disconnected sample workspace guard and fresh browser profile.

## Verification
- Four dependency-light regression files passed using the installed TypeScript transpiler; the new study-time test also passed with the process timezone set to America/Los_Angeles. Changed TS/TSX source passed syntax diagnostics, and screenshot script passed Node syntax check.
- Full project type-check/build and new browser interactions have not been executed in this environment. Run Verify-And-Start-Mobile.cmd in the R7 source folder after applying R8, then Test-Latest-Mobile.cmd with the newly started server.
- Existing production data, schema, artwork and hosting have not been changed. Authenticated integration, full recovery, remaining secondary workflows, visual fidelity and native iPhone integration are still release gates.
