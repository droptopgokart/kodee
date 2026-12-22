@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Kodee needs Node.js 22 or newer.
  echo Install Node.js LTS from https://nodejs.org and open this launcher again.
  pause
  exit /b 1
)
echo Starting Kodee at http://127.0.0.1:3210
echo Keep this window open while controlling your lights.
echo Open the address above in your browser.
node server.mjs
pause
