# ADP One — mobile-only round 4

Apply over the Round 3 portable folder. Stop the running preview, extract and replace matching files, then run Start-Staging.cmd. Capture-Screenshots.cmd now captures only 390×844, with full-length pages where appropriate. For the focused check, run Test-Mobile-Financials.cmd instead while the preview is running. It attempts account creation, expense creation, editing, deletion confirmation/cancellation, and deletion of isolated sample records. Its report and modal screenshots appear in a new timestamped screenshots folder. It uses a fresh disposable browser profile, checks disconnected fitness state, and does not touch live records. A failed test is evidence to investigate, not a completed workflow.

## Immediately available in the prebuilt preview
- Mobile shared dialogs: scrollable, viewport-aware bounds, larger 44px fields, 16px input type, dark contrast and full-width actions. The CSS targets portalled dialogs outside the application root. The finance editor Figma frame 21:2068 supplied the colors, field geometry and action hierarchy; existing modal semantics retained, not a pixel-perfect full-screen replacement.
- Mobile-only screenshot script and focused interaction check. Existing desktop/tablet source is retained.

## Editable source only — requires a new application build
- Finance client validation via the existing financeSchema before any save, including preview writes.
- Preserve paused recurring-payment status when edited; clear destination account on non-transfer entries; enforce positive transaction amounts; surface errors within the editor; expose account editing and show distinct create/edit dialog titles.
- The bundled JavaScript was NOT rebuilt. These source changes do not take effect in the current prebuilt preview. Dependencies from the lockfile are required to rebuild; do not deploy this patch to production.

## Checks performed here
- Node syntax check for the capture script; CSS parsing; TypeScript syntax/transpilation for finance component (not a full typecheck).
- Local preview startup, entry assets, served CSS identity, blocked production account API and writes, blocked service worker and traversal: passed.
- Browser navigation to loopback failed with ERR_BLOCKED_BY_ADMINISTRATOR; no new rendered screenshots or interaction results are claimed. Existing five regression suites were not rerun because the application dependencies are not installed. Test the mobile preview on Windows before accepting these changes.
- Production Supabase/D1 data, original artwork, authentication and compiled JavaScript unchanged. D1 recovery and native device tests remain blocked.
