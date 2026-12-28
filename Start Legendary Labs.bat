@echo off
setlocal
title Legendary Labs - Local Preview
pushd "%~dp0" || goto :error

node -e "const [major,minor]=process.versions.node.split('.').map(Number);process.exit(major>22 || (major===22 && minor>=12) ? 0 : 1)" >nul 2>&1
if errorlevel 1 (
    echo Please install Node.js 22.12 or newer from https://nodejs.org/ and try again.
    goto :error
)

if not exist "scripts\preview.js" goto :missing
if not exist "src\lab.js" goto :review
if not exist "node_modules\esbuild\package.json" goto :install
if not exist "node_modules\three\package.json" goto :install
goto :build

:install
echo Installing project dependencies for the first run...
call npm.cmd ci --no-audit --no-fund
if errorlevel 1 goto :error

:build
echo Building Legendary Labs...
node scripts\build.js
if errorlevel 1 goto :error

:review
if not exist "dist\index.html" goto :missing
echo Close this window to stop the local server.
node scripts\preview.js --open
if errorlevel 1 goto :error
popd
exit /b 0

:missing
echo Preview files missing. Keep this launcher alongside dist and scripts\preview.js.
:error
echo Could not start Legendary Labs.
pause
exit /b 1
