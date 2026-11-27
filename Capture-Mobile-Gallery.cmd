@echo off
setlocal
cd /d "%~dp0"
echo Keep the verified mobile preview running in another terminal.
node scripts\capture-mobile-gallery.mjs
set "RESULT=%ERRORLEVEL%"
if not "%RESULT%"=="0" echo Capture did not fully pass. Check the output and any gallery before publishing.
pause
exit /b %RESULT%
