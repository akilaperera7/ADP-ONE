@echo off
setlocal
cd /d "%~dp0"
set "ADP_PREVIEW_PORT=5173"
echo Keep Verify-And-Start-Mobile.cmd running.
node local-preview\screenshots.mjs --source --academics-only
if errorlevel 1 echo Review academics-fidelity-report.json or capture-report.json.
pause
