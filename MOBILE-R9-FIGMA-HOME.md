# ADP One R9 — Figma mobile reconstruction, Home and dock

## Scope
Applied on the cumulative R8 source. The canonical target is Figma node `10:664` (mobile Home) and component `1:99` (Home-active navigation). Other main screens and wider layouts are not reconstructed in this patch.

This is a presentation-component replacement: `FigmaMobileHome` replaces the legacy Home hierarchy on phone-sized viewports. The legacy wide-screen Home stays intact. Existing navigation, account hooks, finance data loading, recorded nutrition, habit progress and weight measurements are reused. No database schemas, API routes, authentication code, or production records were modified.

## Figma geometry
- Content width 350 at 390 px, horizontal margin 20.
- Header ribbon 36 px and settings control 44 px.
- Greeting 21 px, heading 28 px, 6 px vertical spacing.
- Four 52 px metric rings with values rather than decorative icons. The Habits setting can hide its ring.
- Two agenda entries with access to all other entries via Calendar; additional count shown when necessary.
- Three live macro rings in a 91 px chart; 93 px bars, four compact nutrient chips.
- Body-weight trend 130 × 36 when data is available.
- Two 44 px quick actions.
- Dock 358 × 64 at 390 px; 50 px raised Home; correct five-tab order.

## Intentional differences / blockers
- The actual operating system supplies status bar and home indicator. Do not fake them in HTML.
- Values use live workspace records or explicitly identified sample data, not Figma demo values. Unknown nutrient values display a dash; partial amounts are marked. Long custom quotes, extra events, and large data values can extend the layout.
- Sign-in remains available in the compact sample-workspace line. Notifications remain reachable in Settings.
- Local previously exported ribbon and five navigation SVG assets are retained. Figma's current temporary asset URLs cannot be resolved in this environment, so the existing settings icon remains; exact asset equivalence and rendered geometry still require visual QA. Charts are generated from real data instead of static demo graphics.
- Full dependency installation and compilation are blocked here by DNS resolution of the package registry. The prior prebuilt preview is unchanged. Use the source server at port 5173.

## Checks performed here
- TypeScript transpilation/syntax: three TSX files passed.
- CSS parse and JavaScript syntax: passed.
- Four dependency-light regression files: passed (mobile finalization, nutrition period, preview documents, study time).
- Existing six navigation/logo SVG files parse and are nonempty.
- Full type check, app build, mobile rendered screenshot comparison: pending on Windows.

## Install / verify
1. Stop the source server and overlay this ZIP on the working R8 directory.
2. Run `Verify-And-Start-Mobile.cmd` and keep its source server running.
3. Run `Capture-Home-Fidelity.cmd`. It only captures Home on the disconnected sample source server at 390 × 844, and generates `home-fidelity-report.json` with actual browser geometry and asset loads.
4. Review the screenshot with Figma Home. A passing geometry report is not sufficient to prove complete visual fidelity. Do not publish production.
