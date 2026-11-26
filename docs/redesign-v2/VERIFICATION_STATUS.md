# ADP One v2 — implementation checkpoint

23 November 2026. Release status: NOT READY FOR PRODUCTION.
Production remains version 41. No production deployment, database migration, user-record edit, push test, or subscription change was performed.

## Implemented in source

- Shared dark glass shell; supplied ribbon branding; required five-tab order and raised Home. Existing navigation glyphs are provisional. Three replacement families were presented separately; none is approved.
- Expanded Home nutrition, weight and habits; account-backed Home card preferences; grouped Settings linked to real controls and export.
- Tasks overview, history and filters; course overview/topics/notes/resources with authenticated storage; existing timer and task editor retained.
- Manual finance accounts, income/expense/transfers, monthly recurring forecasts and posting, overall budget/category spending, editable goals/debts and ledger entries. Transfers do not count as spending. JSON export includes finance and courses.
- Full-day calendar using the existing editor and recurrence engine, horizontal week grid, current-time indicator.
- Violet Training scope and no upper decorative faces; paired full-body Vegeta workload illustration with completed-set data. The paired asset is a newly rendered interpretation of the supplied reference, not an exact extracted original. Final art fidelity is not signed off.
- Existing Web Push service extended with foreground banners, category/quiet-hour/privacy/sound preferences, ten-minute snooze receipts, recurring finance opt-in, and user-triggered provider test. No native APNs client exists.

## Verified evidence

- TypeScript and production build passed before final packaging; packaging reruns both against the saved source.
- Five automated test files passed: 46 existing data-integrity checks, 13 workout recovery checks, 14 reminder/timezone/DST assertions plus Web Push encryption, nutrition mapping tests, and new finance/snooze/SQLite isolation checks. Encryption/provider-request construction is not device delivery.
- Logical backup restored to in-memory SQLite through migrations 0000–0015: 27 source tables, 530 rows, original row counts retained and zero foreign-key violations. New tables remain empty. No production restore performed.
- Browser preview: correct navigation order, Training upper screen, full-body muscle card, Settings/Notifications, test banner, Home nutrition link, Home habits link, course topic creation, and full-day calendar rendered.
- Preview finance: opening balance €100 followed by €10 expense resulted in €90 balance and €10 spending. Editing controls added afterward compile but have not received a second interactive pass.
- Preview Home layout: unchecking Weight removed its Home card, confirmed by rendered DOM. This proves preview behavior, not authenticated persistence.
- Home container widths 320, 375, 390 and 430 CSS pixels checked. Desktop scrollbars consume 15px of content width. No horizontal body overflow observed in checked Home layouts. This is not a full all-screen/device responsiveness certification.
- Screenshots are ordinary browser captures containing a 390×844 iframe, NOT exact 390×844 PNG exports. Cropped capture timed out. Sample data is clearly labeled. No production personal records appear in screenshots.

## Remaining release gates / implementation gaps

1. User approval of final navigation icon family; implement approved vectors and review active/inactive states. Existing generic glyphs are not an accepted final design.
2. Isolated authenticated staging with two test accounts and refreshed backend configuration. Existing local tests use SQLite and mocked/controlled integration boundaries; authenticated browser saves, refresh, logout/relogin, multi-device and full Supabase/D1 flows remain unverified. Production data cannot serve as disposable test fixtures.
3. Full visual regression across all 14 references and subpages. Current result is an implementation pass, not pixel-matched acceptance. Workout detail and progress retain legacy composition; typography, art placement, settings detail layout, all widths and light-theme contrast require further review. App-installed icon/splash assets still require ribbon branding.
4. Tasks retain existing CRUD but do not yet support user-configurable task recurrence or custom habit definitions. Finance has an overall budget, not category budget caps or a full historical analytics suite. Dedicated delete/undo ledger UX and account editing are incomplete. Language/units are displayed accurately as English/metric, not configurable translations/conversions.
5. Physical iPhone is unavailable. Installed PWA permission/denial, locked-screen/background/terminated delivery, Notification Center, Focus, revocation, offline retries and exact-item opens must be demonstrated on a real phone. Existing production scheduler configuration/health needs live verification; no scheduling delivery claim is made.
6. Native iOS wrapper/project, macOS/Xcode, Apple team/signing identity and APNs credentials are unavailable. Native local/APNs scheduling and notification actions are NOT IMPLEMENTED and are BLOCKED. Web Push is a separate delivery path; it is not described as native APNs.
7. Badge preference/application remains unimplemented. Sound is a web payload preference and subject to platform support. Lock-screen layout is controlled by iOS, not the mockup. Ten-minute snooze is implemented in app/API; iOS lock-screen action buttons have not been implemented or verified. In-app display is suppressed when this browser has an active push subscription to avoid double alerts; simultaneous dual presentation is not implemented.
8. Supabase leaked-password protection was reported disabled by the advisor. No authentication security settings were changed. Logical backups exclude Auth credentials, secrets and provider configuration; full provider recovery readiness is not proven.

## Deployment sequence after gates pass

Retain baseline backup and saved v41. Refresh logical/provider backup before release if records changed. Rehearse additive migrations on staging; compare original row counts and IDs and run authenticated regressions. Apply only migrations 0013–0015 through the established Sites deployment pipeline. Deploy the exact saved/tested commit. Verify account-scoped read/write, data counts and notification health after publication. Roll back code to saved v41 if needed; preserve additive columns/tables and all newer user rows. Never restore old snapshots over newer data without a specific reconciliation plan.

## Real iPhone test record to complete

Record model, iOS version, installed PWA or signed native build, app/build version, account alias and timestamps (no tokens). Opt in from a direct user gesture. Schedule an isolated test event, lock device/close app, observe arrival, then test open, snooze, edit, delete and complete cancellation. Repeat with Focus, no network, DST/timezone change, denied/revoked permission and logout. Verify a second account cannot view or change the first account's reminders. Attach redacted evidence only with the user's permission. Provider HTTP success alone is not acceptance.

Official platform references: https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/ and https://capacitorjs.com/docs/apis/push-notifications . Installed Home Screen Web Push requires supported iOS/iPadOS (16.4+); Apple Developer membership is not needed for that web path. Signed native push requires a native project and Apple provisioning/capabilities.
