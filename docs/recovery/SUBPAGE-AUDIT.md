# Mobile subpage audit — 2026-11-27

Scope: source-level refinement against current Figma detail frames; runtime screenshots and iPhone acceptance pending. Existing account isolation, persistence and domain validation retained. The register contains state variants, component boards and historical frames as well as pages; this pass is not a claim of acceptance of all register entries.

| Family | Implemented | Verification still needed |
|---|---|---|
| Academics | Courses, Exams, Study history, Tasks routes; course return, existing course tabs, manual study/task/exam editors | Empty and populated course lists, note guard, task saves, event conflict handling |
| Financials | Budgets, recurring payments, savings, debt, full ledger as separate routes; existing accounts and insights; transaction and goal editor styling | Zero/one/two accounts, balances, transfer and recurring validation, edited and deleted records |
| Training | Plan, routine management, monthly workout history, cardio and routine/exercise editors | Plan selection, workout lifecycle, active session and progress, sheet interaction, violet light/dark |
| Nutrition | Diary retained, library with Foods/Recipes, micronutrients detail, food and recipe editor styling | Date/meal focus, search, recipe calculations, incomplete nutrient data and account-isolated fixtures |
| Calendar | Event and exam editor presentation | Day/week/month, timed/all-day, conflicts, recurrence, reminders |
| Home | Body weight page reference identity and weight editor | Save and reload real measurement, empty history |
| Daily | Habit editor, existing Tasks/Habits, Habit Details and Analytics | Custom habit persistence and task filtering, dock behavior |
| Settings/account | Earlier dedicated settings routes retained; mobile auth presentation | Supported preference saves, read-only capabilities, native notification and auth provider states |

## Reference frames opened in this pass

3:346, 3:403, 3:454, 7:857, 19:1657, 7:416, 7:500, 7:456, 7:540, 19:1702, 20:1777, 7:1195, 16:1656, 10:1652, 10:1702, 10:1402, 7:1018, 19:1606, 10:1362, 19:1741, 151:4449, 68:2637. Other frame IDs used in source preserve existing register mappings; exact per-frame artwork and pixel matching remain to be checked.

## Review procedure

Fetch fix/settings-refinement, run Verify-And-Start-Mobile.cmd, keep verified isolated sample preview running. Run Capture-Mobile-Refinement.cmd (390×844 and 320×844) and Capture-Mobile-Gallery.cmd (390×844, versioned gallery). Capture scripts now include new direct routes and nested course/nutrition tabs; skipped/failed cases are not evidence of completion. Editors and record-dependent states still require manual interaction review. No current rendered captures, build result or physical Safari result were available to the agent.
