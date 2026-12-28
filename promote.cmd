@echo off
setlocal
if "%~1"=="" (echo Drop a ClickReel ZIP or JSON on this file. & pause & exit /b 1)
where node >nul 2>nul || (echo Install Node.js 24 from https://nodejs.org & pause & exit /b 1)
if not exist "%~dp0..\OpenLaunch\cli.js" (echo Put OpenLaunch next to ClickReel. & pause & exit /b 1)
if not exist "%~dp0..\OpenLaunch\node_modules\playwright-core\package.json" (
 pushd "%~dp0..\OpenLaunch"
 call npm.cmd ci --no-fund --no-audit
 if errorlevel 1 (popd & pause & exit /b 1)
 popd
)
node "%~dp0promote.mjs" "%~f1"
pause
