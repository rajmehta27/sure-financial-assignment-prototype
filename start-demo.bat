@echo off
cd /d "%~dp0"
title ScorePath demo
node -e "process.exit(+process.versions.node.split('.')[0]>=22?0:1)" 2>nul
if errorlevel 1 (
  echo Install Node.js 22 or later from https://nodejs.org and run this again.
  pause
  exit /b 1
)
call npx --yes pnpm@10.28.0 install --frozen-lockfile
if errorlevel 1 (
  echo Setup failed. Check your internet connection and run this again.
  pause
  exit /b 1
)
node scripts\demo.mjs %*
pause
