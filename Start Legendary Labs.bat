@echo off
setlocal
title Legendary Labs - Local Application
pushd "%~dp0" || goto :error

node -e "const [major,minor]=process.versions.node.split('.').map(Number);process.exit(major>22 || (major===22 && minor>=12) ? 0 : 1)" >nul 2>&1
if errorlevel 1 (
    echo Install Node.js 24.7 or newer for local mode. Static preview requires at least 22.12.
    goto :error
)

if not exist "scripts\preview.js" goto :missing
set "MODE=local"
set "PORT=4174"
if /i "%~1"=="static" set "MODE=static"
if not exist "src\lab.js" set "MODE=static"
if "%MODE%"=="static" set "PORT=4173"
echo Legendary Labs - %MODE% - http://127.0.0.1:%PORT%/
node -e "const s=require('node:net').createServer();s.on('error',e=>{console.error(e.code==='EADDRINUSE'?'Port %PORT% is busy. Close the existing server before restarting.':e.message);process.exitCode=1});s.listen(%PORT%,'127.0.0.1',()=>s.close())"
if errorlevel 1 goto :error
if not exist "src\lab.js" goto :review
where npm.cmd >nul 2>&1
if errorlevel 1 (
    echo npm.cmd is required. Install Node.js with npm.
    goto :error
)
if "%MODE%"=="local" (
    if not exist "server\app.js" goto :missing
    node -e "if(typeof require('node:crypto').argon2!=='function')process.exit(1)"
    if errorlevel 1 (
        echo Local mode requires Node.js 24.7 or newer with Argon2. For a static preview, run this file with the static argument.
        goto :error
    )
)
if not exist "node_modules\esbuild\package.json" goto :install
if not exist "node_modules\three\package.json" goto :install
goto :build

:install
echo Installing project dependencies for the first run...
call npm.cmd ci --no-audit --no-fund
if errorlevel 1 goto :error

:build
echo Building Legendary Labs...
if "%MODE%"=="local" (
    echo Homepage: http://127.0.0.1:4174/   Golden: http://127.0.0.1:4174/golden/
    echo Manager: http://127.0.0.1:4174/layout   Press Ctrl+C to stop.
    call npm.cmd run local -- --open
    if errorlevel 1 goto :error
    goto :done
)
node scripts\build.js
if errorlevel 1 goto :error

:review
if not exist "dist\index.html" goto :missing
echo Close this window to stop the local server.
node scripts\preview.js --open
if errorlevel 1 goto :error
:done
popd
exit /b 0

:missing
echo Required project files missing. Keep the launcher with the project scripts and build.
:error
echo Could not start Legendary Labs.
if not defined LABS_NO_PAUSE pause
popd
exit /b 1
