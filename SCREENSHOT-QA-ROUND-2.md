# ADP One — screenshot QA, round 2

Input: 2026-11-24T10-21-54-522Z.zip, 39 PNG viewport captures and capture-report.json; previous staging polish on reported baseline 15c3dd8. Reviewed all three contact sheets (390×844, 1024×900, 1440×900). All 39 captures were reported captured; no document-level horizontal overflow was reported. This does not establish all nested scroll areas, dialogs or functional flows are correct.

| Finding | Action in this update |
|---|---|
| Academics uses giant circular metric cards at tablet/desktop; Figma 22:2034 uses compact rectangular tiles | Scoped responsive CSS overrides remove aspect ratio, apply compact rectangular surfaces, preserve real metrics and free vertical space; mobile cards capped at 86px. Exact Figma content hierarchy still pending. |
| Pale gray controls in Calendar, legacy Habits, Training History, Progress and Notifications clash with dark theme | Scoped dark-theme control, date/select and segment styles with readable contrast; training retains purple primary actions. Disabled states remain disabled. |
| Settings stretches all groups to full desktop width | Two-column layout for existing top-level panels at 1024px and above. |
| Workout route shows “Opening your workout…” at all sizes | Capture utility opens Training and starts/resumes an isolated sample session, and requires rendered exercise cards before marking capture successful. Actual workout behavior still needs verification. |
| Legacy Habits route is not the integrated Tasks & Habits → Habits tab | Capture utility clicks integrated Habits and Tasks tabs and verifies selection. Compact two-column CSS for existing habit cards. |
| Screenshots stop at viewport bottom | Additional full-document screenshots up to 5000px; report indicates truncation. Nested scrolling areas require separate captures. |

## Other remaining mismatches (not claimed fixed)
- Home body weight and quick actions below the first mobile viewport; verify scrolling and improve hierarchy without removing data.
- Calendar week grid starts at the current scroll position; verify midnight-to-midnight navigation, date controls, event editors and nested scroll.
- Financials uses a legitimate empty sample budget/account state; use isolated populated finance fixture later to validate charts and populated ledger, not invented production values.
- Nutrition: verify diary, library, recipes and detailed micronutrient states beyond first viewport.
- Training: verify original full-body muscle visualization on progress page below fold, plan and workout editing.
- Course detail, task editors, notification interactions, and authenticated data paths need separate tests.
- Exact reference assets, full visual fidelity, production D1 recovery, authenticated end-to-end and iPhone tests still pending.

## Verification on this update
- CSS parsed via PostCSS; Node screenshot script syntax checked.
- Preview starts; all 16 entry assets served; source and served CSS match; production account routes and writes blocked; service worker and traversal blocked.
- No browser render of this new CSS obtained in this environment; user rerun required. No new production build, full regression rerun or new Git commit claimed. Changes are CSS plus local preview tooling only, not backend code.

## Apply
Close the preview command window. Extract this update into the same existing portable app folder, replacing files. Start Start-Staging.cmd and then Capture-Screenshots.cmd. Send the newly timestamped screenshot ZIP. The previous capture remains a baseline. No real data should be entered in the isolated preview.
