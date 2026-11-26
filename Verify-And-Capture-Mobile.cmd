@echo off
setlocal
cd /d "%~dp0"
title ADP One - Complete mobile staging verification
where node >nul 2>&1 || goto missing
where npx >nul 2>&1 || goto missing
node scripts\mobile-source-gate.mjs --capture
if errorlevel 1 echo Verification incomplete. See Mobile-Source-Verification.log and the generated screenshot folder.
pause
exit /b
:missing
echo Install Node.js 24 LTS for Windows with npm, then rerun.
pause
exit /b 1
