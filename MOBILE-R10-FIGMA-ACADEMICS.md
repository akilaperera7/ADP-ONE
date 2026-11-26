# ADP One R10 — mobile Academics reconstruction

Apply over the working R9 source directory. The uploaded R9 Home capture at 390 x 844 passed all eleven measured geometry assertions. Its lower cards sat below the Figma positions partly because three sample agenda events generated an additional count row. R10 moves the extra event count into the Calendar link, preserving access to all events. The prior geometry check is not proof of pixel-identical appearance.

Canonical Academics frame: https://www.figma.com/design/9GV08r2CopoN9JTdmjFVVJ?node-id=7-345

New mobile presentation: seven 28px day buttons, four 57px KPI rings, next-exam hero, compact course progress list, two 169px timer/chart tiles at 390px, academic task summary. The existing wider layout stays unchanged. Day selection opens an optional inline agenda; course list can expand; timer details open the existing focus view. Existing calendar, task editor, course editor and focus logic are retained. Topic progress is based on loaded course documents; unknown or incomplete data is not replaced by demo percentages. Existing shared SVG logo/nav assets remain. Figma temporary asset URLs could not be fetched (DNS failure); ambient gradient is implemented in CSS and data charts are generated from records, so exact visual and static-asset fidelity is unverified. The OS provides status bar and home indicator; no fabricated system UI.

Verified here: three TSX syntax/transpilation checks; screenshot JavaScript syntax; four dependency-light test files (mobile-finalization, nutrition-period, preview-documents, study-time). No full TypeScript type check, new build, authenticated test or actual R10 browser comparison performed here. No production data changes. Existing preview bundle is unchanged; use source server.

Install: stop the running server, extract patch into working R9 folder replacing matching files, run Verify-And-Start-Mobile.cmd, then Capture-Academics-Fidelity.cmd. Upload the newest screenshots folder with academics-fidelity-report.json. Capture-Home-Fidelity.cmd remains available for the compact agenda change.
