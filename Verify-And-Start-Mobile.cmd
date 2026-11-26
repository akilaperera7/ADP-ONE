@echo off
setlocal
cd /d "%~dp0"
title ADP One - Verify current mobile source
where node >nul 2>&1 || goto missing
where npx >nul 2>&1 || goto missing
node --version
node scripts\mobile-source-gate.mjs
if errorlevel 1 (
  echo Verification stopped. See Mobile-Source-Verification.log for the cause.
  pause
  exit /b 1
)
exit /b 0
:missing
echo Install Node.js 24 LTS for Windows, including npm, then run this script again.
echo The portable Start-Staging.cmd still works without installation but shows the previous compiled build.
pause
exit /b 1
