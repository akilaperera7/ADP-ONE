# ADP One — local staging polish

Baseline: user-provided ADP-One-Windows-Portable.zip, reported commit 15c3dd8. No production access or changes. No new commit or optimized JS build is claimed.

## Changes
- Home styling targets Figma 10:664: teal gradient greeting, 21px heading, compact 28px Today title, glass panel borders and shadows, 48px teal quick actions, wrapping compact KPI labels.
- Shared mobile dock targets the existing 1:99 component: 64px dock, 50px circular elevated Home, 24px icon slots, active-tab glass styling, keyboard focus. Existing navigation assets, links and actual values retained.
- The same CSS file is imported by editable source and served as a local-only additional stylesheet in the prebuilt preview. It does not modify the bundled JS or database code.
- Windows startup reports missing files/runtime failures; an alternate system Node launcher and bundled-runtime screenshot launcher are included.
- Screenshot utility records route-by-route captures/failures and basic document width metrics, uses a separate temporary profile, and supports a configurable browser path and port.

## Verified here
- The source archive was successfully extracted. Bundled runtime is a Windows x64 PE executable; Windows execution has not been tested here.
- Node syntax checks on preview server and screenshot utility passed.
- HTTP verification passed for the isolated account fixture, all 16 entry assets, identical source/preview CSS, blocked account services and writes, blocked service worker and path traversal.
- New CSS parsed successfully with PostCSS.

## Not verified here
- Browser screenshot: Chromium returned ERR_BLOCKED_BY_ADMINISTRATOR when opening the preview. No images of the rendered application were obtained. No claim of exact Figma parity.
- Full dependency installation/build and the five existing regression suites were not rerun in this environment; their previous results are retained in the original package, not attributed to this patch.
- Actual Windows launch and screenshot utility execution require a local device.
- No production data, API routes, auth, nutrition deduplication, D1 schema, workout storage or native notification behavior was changed.

## Next QA gate
Run the portable preview and capture the main routes. Compare actual Home, Finance, Academics, Training, Calendar, Nutrition and Tasks/Habits screens with the current Figma frames. Prioritize existing functional flows and original artwork. Verify any new source-code changes in a dependency-enabled staging environment before deployment. Production D1 recovery and authenticated end-to-end tests remain blockers.
