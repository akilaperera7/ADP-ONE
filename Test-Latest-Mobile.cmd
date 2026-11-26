@echo off
setlocal
cd /d "%~dp0"
set "ADP_PREVIEW_PORT=5173"
echo Keep the latest Verify-And-Start-Mobile server running on port 5173.
echo This opens a fresh headless browser profile with disconnected sample data.
node local-preview\screenshots.mjs --source
if errorlevel 1 echo Some tests did not pass. See mobile-interaction-report.json and capture-report.json in the latest screenshots folder.
pause
