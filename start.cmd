@echo off
setlocal
where.exe node.exe >nul 2>nul
if errorlevel 1 (
  start "" "%~dp0docs\index.html"
  exit /b
)
node.exe "%~dp0serve.cjs" --open
if errorlevel 1 pause
