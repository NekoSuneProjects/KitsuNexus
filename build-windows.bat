@echo off
rem ===========================================================================
rem  One-click Windows build (electron-builder).
rem
rem    build-windows.bat             installer + portable (+ zip if configured)
rem    build-windows.bat portable    portable .exe only (fastest, for testing)
rem    build-windows.bat installer   NSIS installer only
rem
rem  Output goes to the dist\ folder, which opens when the build finishes.
rem  Works in any electron-builder project (KitsuNexus, KitsuMonitor, ...).
rem ===========================================================================
setlocal EnableExtensions
cd /d "%~dp0"

set "MODE=%~1"
if "%MODE%"=="" set "MODE=all"
set "EB_ARGS="
if /i "%MODE%"=="all"       set "EB_ARGS=--win --x64"
if /i "%MODE%"=="portable"  set "EB_ARGS=--win portable --x64"
if /i "%MODE%"=="installer" set "EB_ARGS=--win nsis --x64"
if not defined EB_ARGS (
  echo [ERROR] Unknown mode "%MODE%". Use: all, portable or installer.
  goto :fail
)

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js was not found. Install it from https://nodejs.org and try again.
  goto :fail
)
if not exist "package.json" (
  echo [ERROR] package.json not found next to this script.
  goto :fail
)

for /f "usebackq delims=" %%A in (`node -p "require('./package.json').build.productName"`) do set "APP_NAME=%%A"
for /f "usebackq delims=" %%A in (`node -p "require('./package.json').version"`) do set "APP_VER=%%A"
title Building %APP_NAME% %APP_VER% (%MODE%)
echo.
echo ===== Building %APP_NAME% %APP_VER% for Windows x64 (%MODE%) =====
echo.

rem --- Install dependencies the first time --------------------------------
if not exist "node_modules\.bin\electron-builder.cmd" (
  echo [1/3] Installing dependencies...
  set "ONNXRUNTIME_NODE_INSTALL=skip"
  if exist "package-lock.json" (call npm ci) else (call npm install)
  if errorlevel 1 goto :fail
) else (
  echo [1/3] Dependencies already installed.
)

rem --- KitsuNexus only: build the updater helper if it is missing ---------
if exist "updater\package.json" (
  if not exist "updater\updater.exe" (
    echo [2/3] Building the updater helper...
    pushd updater
    call npm install
    if errorlevel 1 (popd & goto :fail)
    call npx --no-install electron-builder --win --x64 --publish never
    if errorlevel 1 (popd & goto :fail)
    copy /y "dist\updater.exe" "updater.exe" >nul
    popd
  ) else (
    echo [2/3] Updater helper already built.
  )
) else (
  echo [2/3] No updater helper in this project, skipping.
)

rem --- Build ----------------------------------------------------------------
echo [3/3] Running electron-builder %EB_ARGS% ...
set "CSC_IDENTITY_AUTO_DISCOVERY=false"
call npx --no-install electron-builder %EB_ARGS% --publish never
if errorlevel 1 goto :fail

echo.
echo ===== BUILD OK =====
for %%F in ("dist\*%APP_VER%*.exe" "dist\*%APP_VER%*.zip") do if exist "%%~F" echo   %%~fF
echo.
start "" explorer "%CD%\dist"
if not defined NO_PAUSE pause
exit /b 0

:fail
echo.
echo ===== BUILD FAILED - see the messages above =====
if not defined NO_PAUSE pause
exit /b 1
