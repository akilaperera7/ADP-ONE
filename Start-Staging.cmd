@echo off
setlocal
cd /d "%~dp0"
if exist "runtime\node.exe" (
  "runtime\node.exe" local-preview\serve.mjs
) else (
  node local-preview\serve.mjs
)
if errorlevel 1 pause
