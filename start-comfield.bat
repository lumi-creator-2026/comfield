@echo off
rem Double-click to start Comfield on Windows.
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Comfield needs Node.js 22.12 or newer. Download it from https://nodejs.org and run this again.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Installing Comfield for the first time...
  call npm install
  if errorlevel 1 (
    echo npm install failed.
    pause
    exit /b 1
  )
)
if not exist .venv (
  echo Setting up the local ComfyUI bridge ^(comfy-api-proxy^)...
  call npm run setup:local
)
call npm start
pause
