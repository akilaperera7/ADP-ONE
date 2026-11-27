@echo off
setlocal
cd /d "%~dp0"
set "ADP_PREVIEW_PORT=5173"
echo Keep Verify-And-Start-Mobile.cmd running in a separate terminal.
echo Capturing isolated sample screens at 390x844 and 320x844.
node local-preview\screenshots.mjs --source --refinement
set "ADP_RESULT=%ERRORLEVEL%"
if not "%ADP_RESULT%"=="0" echo One or more capture checks failed. Review the latest screenshots\capture-report.json.
echo Screenshot folder: %CD%\screenshots
pause
exit /b %ADP_RESULT%
