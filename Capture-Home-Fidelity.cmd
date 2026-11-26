@echo off
setlocal
cd /d "%~dp0"
set "ADP_PREVIEW_PORT=5173"
echo Keep Verify-And-Start-Mobile.cmd running on port 5173.
echo Capturing reconstructed mobile Home and checking Figma layout dimensions.
node local-preview\screenshots.mjs --source --home-only
if errorlevel 1 echo A layout or capture check did not pass. See home-fidelity-report.json or capture-report.json in the latest screenshots folder.
pause
