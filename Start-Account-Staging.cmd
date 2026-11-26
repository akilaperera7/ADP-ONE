@echo off
setlocal
cd /d "%~dp0"
set ADP_PREVIEW_PORT=8375
"runtime\node.exe" local-preview\serve.mjs --accounts
if errorlevel 1 pause
