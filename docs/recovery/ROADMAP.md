# Outstanding work and acceptance register

## Active release gate — mobile only, 27 November 2026
Owner instruction: execute mobile now; daily tracking has been unavailable for about two weeks. This overrides the prior sequence where full visual polish preceded any usable staging release. Desktop/iPad work is frozen, not removed from future scope.

1. Recover access to existing private hosting and verify the current develop candidate; only pursue missing historical patches that materially affect the safe mobile release. Preserve existing records and avoid production resets.
2. Fix blocking iPhone navigation and logging defects. Validate sign-in/account switching, nutrition/food diary, training/workout logging, financial transactions, tasks/habits, calendar and academic tracking with synthetic accounts. Check persistence, legacy data compatibility, ownership, duplicate retries, and mobile keyboard/safe areas.
3. Compare core mobile screens to approved Figma at 390 × 844 and fix blocking visual/usability issues. Document remaining nonblocking visual differences separately for owner decision; never label them accepted without approval.
4. Deploy the reviewed candidate privately, record exact commit and URL, verify access controls and Safari behavior, and provide the owner the usable link plus a short acceptance checklist. If live account/storage access is unavailable, report that specific blocker; do not substitute a mock preview as a functioning release. Confirm rollback path and preserve production data.
5. Once the owner can safely resume daily tracking, continue remaining mobile fidelity and functional polish in increments. Desktop/iPad and optional features remain deferred until explicitly resumed.

M00 local baseline passed on `2c01d993` (95 tests, typecheck, build, Worker and private-file checks). [Five synthetic mobile captures](evidence/m00-mobile-baseline.webp). Private hosting and physical iPhone verification remain open. M01 is the next local task.

The detailed register below remains valid as a backlog; its numeric order does not override this active release gate.

Use FRAME-REGISTER.csv for individual frame IDs and open evidence tasks. It inventories the Figma page and nested phone-sized variants, including draft, desktop and comparison boards. Confirm the selected variant against the current index and user decisions before changing a screen. A screenshot of a route establishes only the state actually shown.

| Priority | Owner | Work and current evidence | Close when |
| --- | --- | --- | --- |
| 0 | Supervisor / 06 | Locate audited ZIP, second Commander handoff and paused Supervisor changes. Known missing agent packages are listed in RECOVERY-AUDIT.md. Earlier Git history and the new development tree are recoverable from the master bundle. | Hash, compare trees and merge only missing work. Record provenance for each delta. |
| 0 | 06 | Existing hosting project could not be opened from this account. No hosted revision or audience verified. | Read existing private staging identity and revision, compare to GitHub, preserve newer changes and verify access to isolated staging services. |
| 1 | 01 / 02 | Shared navigation has labels, raised central disc and colored button outlines. Figma's five glyphs sit in an even dark pill. Header controls and preview banner change vertical alignment. See boards 76:3340, 79:3727, 86:3409. | Retain Academics, Financials, Home, Training, Calendar order. Icon-only, no visible labels or raised disc/selected background; preserve accessible names. Compare all five active states, typography, safe areas and Back navigation. |
| 1 | 02 | Home 10:664 and Academics 7:345 comparisons show different accent fills, compactness and chart/row spacing. Settings 7:1236 has different section groupings. Board 158:4470 contains alternatives. | Confirm current variants, compare content-matched captures and retest both Home widget links and Settings actions. |
| 1 | 04 | Finance 3:263 shows additional Accounts action and an empty spending chart on sample data. Course Notes 27:2597 has prior fixture and integration captures. | Test funded and empty fixtures, reconcile cards/ledger density, legacy notes, editing, uploads and unsaved navigation. |
| 1 | 03 | Training 7:908 hero art is inset. Progress 10:1211 now has four 59px-minimum mobile cards; header, period tabs, heatmap density, trend charts and muscle panel position still differ. Streak label shows “1 weeks” on the test fixture. | Reconcile hierarchy, captions and spacing, retain real values and Training-only violet art, then verify workout details and back navigation. |
| 1 | 03 | Nutrition 133:4234 and diary 72:2998 differ in summary order, tile sizes and action placement; Log food remains below the initial diary viewport. Chooser 72:3029 and log sheet 93:3504 are integrated. | Compare current approved dashboard and all diary/portion/recipe, keyboard, empty and retry states. |
| 1 | 02 | Calendar 7:578 has its own toolbar, date strip and grid density. Tasks 10:783 uses different filters and list/card density. The habits route captured a daily checklist in place of the 10:913 tracker. | Map the correct tracker entry and compare with matched data. Test day/week/month, midnight overlap, 146:4467 detail dock and 151:4449 analytics. |
| 1 | 01 / all | Current render pairs cover selected views. Remaining frame and modal states lack matched current evidence. | Each applicable phone frame has a route/journey, dataset, screenshot, discrepancy disposition and user acceptance where necessary. |
| 2 | 05 / all | Synthetic Worker tests passed ownership, stale writes, recovery, projects and private files. Browser replay used intercepted synthetic data for Training and Diary. | Recheck sessions, real staging auth, row-level security, legacy reads, offline/lost-response retry, isolated file scanning and account switching against two staging accounts. |
| 2 | 02 / 04 | Validate complete functional scope in PROJECT-INSTRUCTIONS.md §8. Open items include recurring finance, transfers, timer, recurrence, notifications, exports and backups. | Run named end-to-end journeys with before/after record counts and second-account negative tests, recording bugs separately. |
| 3 | 06 | Private HTTPS iPhone release and actual deployed SHA unavailable. Local Chromium and synthetic Worker evidence is in the package. | Deploy verified candidate to private staging, confirm unauthorized access is denied and verify Safari, keyboard, safe areas, Home Screen and persistence on a physical iPhone. |
| 4 | Supervisor | User visual acceptance open. | Present matched captures, decisions and the exact tested revision. Tag accepted releases on main. |
| 5 | All | Desktop, iPad and optional integrations deferred. | Begin after mobile acceptance, retaining existing wider-layout behavior. |

## Decisions carried forward

The full user instructions are included verbatim. Figma is authoritative for appearance. Home stays centered, Training alone uses the violet artwork, and Nutrition and Tasks/Habits open from Home. Preserve user accounts, data relationships and legacy records. No bank sync requirement. Use isolated synthetic data for QA. Apply no recovered patch until its absence has been established. Further approval transcripts from inaccessible conversations are missing.
