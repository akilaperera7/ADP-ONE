# Checkpoint: no final acceptance claimed

All original boxes remain unchecked until their entire condition is independently satisfied.

# ADP One final acceptance checklist

## Safety / audit
- [ ] Source files, framework, routes, data access, auth and Supabase schema have been inspected.
  - Status: Audit completed; see AUDIT_AND_ROLLBACK.md.
- [ ] Production data backup confirmed and rollback path documented.
  - Status: Logical backups saved and SQLite restore rehearsed; provider/Auth backup excluded.
- [ ] No old user data overwritten; no mockup numbers copied to DB.
  - Status: No production writes or migration performed.
- [ ] User-scoped access verified (including account boundaries).
  - Status: Automated isolation tests pass; authenticated browser multi-account test pending.

## Appearance
- [ ] 390×844 iPhone screens visually compare to all 14 numbered mockup references.
  - Status: Sampled preview checked; full 14-screen comparison incomplete.
- [ ] Style tokens consistently applied (typography, spacing, curvature, card borders/elevation, focus rings).
  - Status: Shared tokens implemented; legacy overrides and contrast still require review.
- [ ] Lucide/custom line icons replace emoji in Habits and match other views.
  - Status: Line icons used in new cards; legacy habit views retained.
- [ ] Layouts safe on 320, 375, 390, 430px widths; no clipped text/overlap.
  - Status: Home checked at four container widths; all-screen checks pending.
- [ ] Floating nav, safe areas and tap target sizes verified.
  - Status: Order/raised Home observed; real-device safe-area and all targets pending.
- [ ] Training uses Ultra Ego styling ONLY; wallpaper faint, contrast good, no Vegeta face/head anywhere in upper-right header/background, full front/back Vegeta body dummy in muscle distribution.
  - Status: Upper faces removed by shared shell; full-body figure observed; art fidelity pending.
- [ ] Calendar/other sections are standard dark glass without Ultra Ego artwork.
  - Status: Artwork scoped to Training.

## Functionality
- [ ] Home Nutrition card opens detail; Home Habits card opens Tasks & Habits.
  - Status: Both Home links verified in browser preview.
- [ ] Nutrition macro/micro metrics and weight graphs are consistent across views.
  - Status: Shared data selectors used; preview macros agree with rounding; all metrics audit pending.
- [ ] Tasks/Habits CRUD, recurrence, completion, streaks and filters work; historical heatmaps accurate.
  - Status: Existing CRUD tests pass; recurrence/custom habit definitions missing.
- [ ] Academics next exam handles only future dates; course pages / tasks / timer work.
  - Status: Future timestamps fixed; course/topic navigation verified; authenticated timer flow pending.
- [ ] Financial income/expense quick entry, recurring payments, account balances, budgets, categories, goals and analytics work; no double count.
  - Status: Calculation tests and preview entry pass; full feature set incomplete.
- [ ] Training start/log/finish exercises, cardio, volume, strength trends and weight records function.
  - Status: Existing recovery tests pass; authenticated complete workout regression pending.
- [ ] Calendar Day/Week 00:00–24:00 timeline scrolls, week x-scroll works; Month view and event editor operate.
  - Status: Week 00:00–24:00 observed; full day/month/editor/device testing pending.
- [ ] Every bottom tab / secondary navigation / back / search / settings affordance opens correct page.
  - Status: Main navigation and sampled secondary links checked; complete affordance audit pending.
- [ ] Cross-page updates happen without duplicates.
  - Status: Existing dedup tests pass; authenticated cross-page checks pending.

## Performance / accessibility
- [ ] Text/background has WCAG AA-level contrast where practical; focus indicators visible.
  - Status: Focus CSS present; formal contrast audit pending.
- [ ] SVG charts and icons have text equivalents/ARIA labels; keyboard support for inputs and tabs.
  - Status: Labels present; full keyboard and screen-reader audit pending.
- [ ] Animations respect reduced-motion settings; loading/empty/error states are clear.
  - Status: Reduced-motion CSS and errors present; all-state review pending.
- [ ] Real tests run with a duplicate staging database; authenticated manual testing documented.
  - Status: SQLite clone tested; authenticated duplicate service environment not available.
- [ ] Screenshot comparison produced for each main view and subpage.
  - Status: Sampled screenshots only; complete subpage comparisons pending.
- [ ] Any remaining unresolved choices are explicitly listed as blockers, not guessed.
  - Status: Open choices and blockers documented explicitly.


## Revision v2 - branding / nav / settings
- [ ] Supplied ribbon-A logo replaces legacy angular A consistently; fallback and dark theme tested.
  - Status: Header ribbon applied; installed app icons/splash still need replacement.
- [ ] Bottom order Academics | Financials | raised Home | Training | Calendar, with central liquid-glass bulge; active/inactive state and deep link navigation tested.
  - Status: Order and raised Home verified; broad deep-link tests pending.
- [ ] Tab ICONS: generic icons rejected; 2-3 custom family proposals presented for approval, then exact approved family implemented. NO unapproved glyph substitution.
  - Status: Three proposals presented; approval pending; existing glyphs provisional.
- [ ] Settings screen links to Notifications, Appearance, Widgets/Layout, Units/Language, Fitness/Nutrition, Account, Privacy/Export; real state shown rather than mocked connection indicators.
  - Status: Grouped real settings and Home controls implemented; language/units read-only.
- [ ] Training upper/right-face imagery removed from ALL three Training screens, while full-body front/back Vegeta muscle-distribution figures remain.
  - Status: Shell face removals apply to Training routes; only overview and progress visually checked.

## Revision v2 - pop-up and lock-screen notifications
- [ ] Settings > Notifications permission status accurately reflects OS / web permission, with user-initiated authorization flow and denial handling.
  - Status: Browser denial state observed; physical iPhone permission states pending.
- [ ] In-app foreground toast/banner works, is dismissible, accessible, and respects reduced motion.
  - Status: Test banner shown/dismissed in preview; authenticated polling unverified.
- [ ] Physical iPhone lock-screen alert demonstrated (not simulator screenshots alone) with app closed and user-opted permission; Notification Center behavior checked.
  - Status: BLOCKED: no physical iPhone access.
- [ ] Notifications use same authenticated event/task/exam/habit/workout IDs, lead times and timezone; scheduled/edit/delete/complete changes cancel/recreate jobs without duplicates.
  - Status: Timing/edit/delete unit coverage passes; end-to-end scheduler not verified.
- [ ] Snooze 10m, Open exact item and optional Mark done work end-to-end and do not overwrite unrelated data.
  - Status: Snooze receipts tested; exact opens and OS actions not fully verified.
- [ ] User preferences: category toggles, quiet hours, sound/badges, lockscreen preview privacy; recurring finance reminders default off until enabled.
  - Status: Categories/quiet/sound/privacy implemented; badge support missing.
- [ ] Token and APNs secrets protected; RLS checks; multi-user/multi-device data and logout revocation tested.
  - Status: Ownership and encryption tests pass; real multi-device/logout/revocation pending.
- [ ] PWA push only claimed on installed Home Screen web app iOS 16.4+, if implemented; native APNs flow verified or marked BLOCKED.
  - Status: PWA status qualified; native APNs BLOCKED and not implemented.
- [ ] Notification tests include foreground/background/terminated, iOS Focus, network retry, timezone/DST and permission revoke.
  - Status: DST unit coverage passes; physical lifecycle/Focus/revoke tests pending.
