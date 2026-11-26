# ADP One — consolidated mobile staging candidate

## Scope and basis
Cumulative R6 base with R7, R8, R9, R10 and the R10 capture-timeout fix. Canonical Figma frames consulted directly: Home 10:664 and Academics 7:345 (prior passes); Financials 3:263, Training 7:908, Calendar 7:578, Nutrition 7:1056, Tasks & Habits 10:783 / 10:913, Settings 7:1236 (current pass). Target 390 × 844. Desktop and tablet are not acceptance targets. Existing wider layouts retained where feasible.

## Implementation and release status
| Area | Current source | Verification / remaining work |
|---|---|---|
| Home / navigation | R9/R10 component hierarchy and dock | Previous R9 geometry 11/11; final cumulative render pending |
| Academics | R10 four KPI rings, course progress, timer/chart | Previous capture blocked; new build/render needed |
| Financials | New 57 px balance rings, safe-to-spend, goal/debt cards, 90 px data-driven spending donut, recent ledger, transaction/transfer actions; existing detailed editor retained | New interactions and data-driven layout need browser verification; monthly calculations intentionally preserved rather than falsely labeled weekly |
| Training | New seven-day indicator, compact hero, next session, three analytics cards, nutrition card, progress/history actions | Existing hero asset retained; exact Figma dumbbell unavailable; strength trend is first exercise with recorded history; cardio link opens existing training tools, not a new standalone cardio editor |
| Nutrition | Compact period-based goals, 105 px macro ring, four nutrient tiles, diary/library navigation; existing food/recipe editors | Source checks only; individual nutrient goal thresholds not invented; complete secondary screen visual matching pending |
| Calendar | Existing event editor and calendar engine retained, 37 px hourly grid, 390 px scroll area, quick links | Day/week/month/agenda runtime and visual checks pending |
| Tasks & Habits | Compact tracker tabs, colored cards, recorded heatmaps, completion controls and trend | Existing fixed habits retained; no arbitrary new habits implementation; verify task, steps and completion workflows |
| Settings | Compact profile and grouped existing settings routes | Native widget controls, additional preference sections and exact Figma content remain incomplete |
| Secondary interfaces | Prior working editors retained, no blanket rewrite | Not yet matched individually to the Figma inventory |
| Native iOS | Existing PWA and reminders preserved | Native widgets and physical-device notification validation remain pending |
| Production | No deployment or production writes performed | D1 recovery/export, auth recovery, real authenticated regression tests remain required |

## Tests performed in this environment
- TSX transpile syntax validation of all seven modified modules: passed.
- PostCSS parse of cumulative mobile CSS: passed.
- JavaScript syntax validation of capture and source-gate scripts: passed.
- Four dependency-light regression files: passed (mobile-finalization, nutrition-period, preview-documents, study-time).
- Reminder test reached its initial 14 assertions, then blocked on missing @block65/webcrypto-web-push; not counted as a pass.
- API routes, lib/fitness, db and drizzle directories compared to R10: unchanged.
- Full strict type-check, dependency installation, compilation, full regression suite and browser render: not performed here; registry DNS and Figma asset download DNS unavailable. No guarantee of full build until local gate succeeds.

The package contains source, lockfile, existing assets (including original full-body Vegeta), and one integrated Windows verification launcher. It deliberately excludes the outdated prebuilt application and Node runtime. It is a staging candidate, not a finished app. No screenshots of the new implementation have been fabricated. Figma exact asset fidelity and actual rendered comparison remain unverified.
