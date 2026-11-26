# ADP One — screenshot QA round 3

Evidence: Windows capture archive `2026-11-24T10-28-35-244Z.zip`. Reviewed mobile, tablet and desktop viewport contact sheets, and the full mobile Home and Progress captures. Capture report: 82 successful captures (45 viewport/section captures, 37 full-document captures); no reported document-level horizontal overflow; three full-document workout-history images capped at 5000px. These are isolated sample-data screenshots, not authenticated end-to-end tests.

## Confirmed improvements in the received screenshots
- Academics metric tiles are rectangular at desktop/tablet and compact circles on mobile.
- Settings now uses two columns at wider sizes.
- The integrated Tasks & Habits Overview, Habits and Tasks tabs render; active workout shows actual sample exercise cards instead of a loading state.
- The original front/back Vegeta muscle artwork is visible on the full Progress screen. Preserve it.

## Round 3 changes (CSS only)
- Home: compress excess vertical spacing, ring sizing, nutrition detail and weight card, retaining the preview sign-in notice, all dynamic metrics, events, nutrient values and widgets. Actual content can still scroll; do not assume all content will fit 844px.
- Calendar: darken the actual planner view selector, filters and date field, improve selected view contrast, preserve existing Month/Week/Day/Agenda functionality and 24-hour grid.
- Workout: replace pale input/check/add-set controls with violet surfaces, preserve 44px minimum controls, validation borders, checked and disabled states.
- Habits: alternate teal/lavender/amber/blue glass card treatments for existing habits, keep recorded heatmap days and streaks; avoid overstretched desktop heatmaps.
- Progress: improve numeric text contrast; Nutrition: size the macro visualization more appropriately on wider screens.

## Verification of this patch
- CSS parser: no syntax errors. Preview verification: startup, 16 entry assets, source/served CSS identity, account and write isolation, service-worker/path-traversal blocks all passed.
- Attempted Chromium rendering in this environment; no screenshot was produced. New visual results therefore remain unverified until run on Windows. No new full build or application regression run claimed. Source changes are limited to the existing staging stylesheet; the prebuilt preview serves it directly. No database, assets, compiled JS, authentication or data-model changes.

## Remaining
- Exact Home and responsive visual matching, finance populated states (current isolated preview legitimately starts with no accounts), course/recipe/food/transaction editors, chart interactions and all secondary workflows require further verification and implementation.
- Full D1 recovery, authenticated runtime tests, actual native notifications and widgets remain release blockers. Do not deploy.

## Apply
1. Close the preview server window.
2. Extract the update into the same portable folder, replacing `app/staging-polish.css`.
3. Double-click Start-Staging.cmd and reopen the browser. Refresh if needed.
4. Review Home, Calendar, active Workout, integrated Habits, Progress and Nutrition. No need to recapture every page just to check this patch.
