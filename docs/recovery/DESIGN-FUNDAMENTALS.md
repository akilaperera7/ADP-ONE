# ADP One — consolidated mobile design fundamentals
Extracted read-only from Figma on 2026-11-27. This is a portable implementation reference, not a redesign or a claim of visual acceptance. The approved boards and current screen nodes override generalized values. Archived comparisons are not implementation targets.

## Sources and precedence
Figma file https://www.figma.com/design/9GV08r2CopoN9JTdmjFVVJ?node-id=23-2412
- Approved navigation 76:3340; approved L Prism brand 79:3727; approved typography 86:3409. These override outdated shell/icon/font variants embedded in older screens.
- Home 10:664; Academics 7:345; Financials 3:263; Training 7:908; Calendar 7:578; Nutrition 133:4234 and lower scroll 139:4420; Tasks 10:783, Habit tracker 10:913 and detail 146:4467; Settings 7:1236. Resolve overlapping alternatives using latest explicit approval; do not declare all retained frames approved.
- Reference-only boards 190:4491, archive 190:4490 and deferred platforms 190:4492 are not active release scope. See FRAME-REGISTER.csv.

## Shared semantic colors
| Role | Hex |
| --- | --- |
| App background | #10121B |
| Card base | #1C2130 |
| Secondary surface | #262C3D |
| Primary text | #F4F5FD |
| Secondary text | #A4ADBF |
| Cyan link/accent | #7FE2E5 |
| Lavender accent | #C5B4FF |
| Teal accent | #69D4CC |
| Neutral control | #39434F |
| Alternate neutral | #4B535F |
These are observed values, not an exhaustive palette. Preserve distinct chart series, status and per-module colors from their actual frames; do not impose one accent on every control.

## Typography (approved board 86:3409)
| Role | Family | Size px | Weight |
| --- | --- | ---: | --- |
| Page title | SF Pro | 28 | Bold |
| Feature heading | SF Pro | 21 | Semibold |
| Card heading | SF Pro | 15 | Semibold |
| Body | SF Pro | 14 | Regular |
| Compact label | SF Pro | 12 | Regular |
| Primary metric | SF Pro Rounded | 32 | Semibold |
| Metric | SF Pro Rounded | 24 | Semibold |
| Compact metric | SF Pro Rounded | 15 | Semibold |
Retained screens also use 9–11px compact captions and 12–17px specific rows/metrics. Follow the actual frame rather than globally forcing the base scale. Use Apple system UI fonts on iOS and Inter fallback elsewhere; use rounded system font where supported, fallback gracefully. Do not bundle Apple font files. Match line height, weights, baseline and text truncation to the target.

## Layout and geometry
Measured at 390 × 844. Standard root mockup radius 32 is the device preview edge, not a mandatory CSS border on the live viewport. Core content width 350, typically 20px horizontal margins. Observed main vertical stack gaps: Home/Finance/Training/Nutrition/Tasks 6px; Academics/Settings 9px; Calendar/Habit detail 8px. Settings internal scroll stack 10px. Common card header width 326 with 8px horizontal gap; representative card insets 12px horizontal / 8px top; compact cards radius 20, hero 24, secondary rounded surfaces 14–18, small controls 8–11. These are measured patterns, not a universal spacing grid. Respect each frame, actual device safe-area insets, keyboard and scrolling. Do not crop content to a fixed 844px or render mock phone chrome in the live app.

## Liquid glass (representative verified layer 133:4267)
350×146 macros-and-energy card; radius 20; 1px gradient stroke.
- Base #1C2130 100%. Overlay linear gradient stops (position, hex, alpha): 0 #3DC9E7 .39; .28 #103B52 .09; .65 #101825 .03; 1 #9970F0 .33.
- Stroke: 0 #78DDEA .76; .46 #5E778A .42; 1 #B299F8 .73.
- Figma gradient transform for both: [[.74,.53,-.13],[-.53,.74,.39]]. Convert geometry correctly to CSS; validate against screenshot rather than treating matrix as a CSS angle.
- Drop shadow black 22%, offset (0,4), blur radius 12, spread 0. Inner shadow #B4F4FF 10%, offset (0,1), radius 5.
- Do not add indiscriminate blur or glow; this sampled card has no backdrop blur effect. Other glass treatments differ.

## Navigation (approved board 76:3340)
Option C behavior: dark/light variants, 358×64 visible capsule, 24×24 solid glyphs, 5 equal destinations Academics | Financials | Home | Training | Calendar. Home centered, no separate selected background or raised disc; only the glyph changes selection color. No visible navigation text, including the selected tab. Keep accessible names (aria-label) and current-page semantics for screen readers. Dark inactive glyph #B4BDC5 and active #56E5E9 sampled from 76:3087/3090/3099/3102. Capsule radius 25 observed in board variants. Preserve exact vector shapes; use approved glyph nodes 76:3087,3090,3093,3096,3099,3102,3105,3108,3111,3114. Owner instruction 2026-11-27 supersedes earlier board caption: all five master components have hidden labels and vertically centered glyphs; board annotation updated. Keep label text out of the visible dock. Older screen instances may still contain obsolete navigation; use board as authority. Maintain safe-area placement. Detail sheets and pages without a dock (e.g. Habit detail 146:4467) must not acquire one.

## Branding (approved board 79:3727)
L Prism, editable vector interpretation; 36px header mark, 151×36 header lockup with 8px gap in board. Dark lockup accent #56E5E9, light accent #007D85. Reuse approved vector, not old Prism A component or a guessed replacement; check latest owner decision before further redesign. This board is the available approved reference; subsequent logo requests without verifiable approval are not assumed final.

## Training-only theme (hero 14:2033 within 7:908)
Background #130C23; card #20152F; secondary #292037; strong violet #8050C1. Hero 350×133, radius 24.
- Fill overlay: 0 #B67BFF .435; .35 #4D247F .12; .72 #231335 .03; 1 #9752E8 .375.
- Stroke: 0 #C49AFF .82; .5 #6B4D9A .52; 1 #A66DF3 .82; 1px; same transform as shared card.
- Drop shadow same as shared card; inner shadow #E1C2FF 12%, (0,1), radius 5.
- Subtle Ultra Ego-inspired artwork, front/back muscle diagrams; preserve assets 119:4000 and lower body state 123:3994. Do not use face portraits or apply theme outside Training. 6–8% artwork opacity is a historical owner preference, not a measured value from this extraction.

## Sheets and interactions
Log food 93:3506 (parent 93:3504): 374×600 at (8,236), radius 28, 12px top/horizontal padding, 10px vertical gap, 1px stroke. Base #1C2130 at .20; white gradient stop alpha .10/.035/0 at 0/.4/1 with overall gradient opacity .20. Stroke white .32/.08/.18 at 0/.55/1; transform [[0,1,0],[-1,0,1]]. Figma glass radius 9, refraction .16, depth 5, lightAngle -45, intensity .36, dispersion 0; black shadow 27%, offset (0,8), radius 26. Browser glass may require visual approximation with CSS; ensure contrast and fallback. Do not force 600px height on every sheet. Use mobile bottom sheet, confirmation, selection and error references 93:3476, 93:3504, 94:3417, 94:3427, 97:3434, 97:3455, 142:4411. Support keyboard, scrolling, safe area, dismissal and unsaved-data guards. Subtle motion preference is recorded; exact timings were not extracted. Respect reduced motion.

## Module-specific implementation
- Home: retain widget layout, daily overview and links into Nutrition and Tasks/Habits.
- Academics: compact course notes (27:2597), course hierarchy, focus and progress; preserve editing and legacy records.
- Financials: balances, transactions, transfers and budgets; match selection and validation states.
- Training: 10:1211 progress hierarchy volume, strength trend, muscle distribution; real values, no invented data.
- Nutrition: 133:4234 compact energy/macro summary, hydration and micronutrients paired; diary 72:2998 immediately visible on entry, chooser 72:3029, log sheet 93:3504; preserve lower scroll 139:4420.
- Calendar: day 10:1842, week 7:578, month 10:1964; 24-hour vertical day timeline.
- Tasks/Habits: 10:783, 10:913, 146:4467, 151:4449; avoid shared dock on detail frame where absent.
- Settings: 7:1236 integrated reference; 158:4472 historical A variant retained, resolve latest approval if discrepancy.
- Use real datasets with correct units, empty/loading/error and permission states; compare chart geometry and typography with relevant frame. No fictitious data in production.

## Implementation and acceptance
Use shared semantic CSS variables/components for common patterns, scoped Training overrides and explicit exceptions. First inspect existing styles; do not duplicate theme infrastructure or wholesale redesign. Map exact frames before edits, compare at 390×844 with matched synthetic data, test actual iPhone Safari safe areas, persistence and controls, and record actual discrepancies. Prefer verified usable private mobile release; cosmetic leftovers require explicit owner acceptance. The full token/asset library has not been rebuilt, CSS was not changed, and prototype or app tests were not run as part of this extraction. The sample values above are not a complete per-layer audit; inspect the target Figma node for exact gradients, charts, effects, interactions and exceptions.
