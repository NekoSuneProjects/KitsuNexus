@echo off
setlocal EnableExtensions
title KitsuNexus - Alberta time zone test

REM ---------------------------------------------------------------------------
REM  Switch this PC to Alberta (Canada) time to test KitsuNexus' clocks, and
REM  switch back afterwards. Your original time zone is saved the first time
REM  you change it, and "Restore" puts it back exactly.
REM
REM  Why two Alberta options: Alberta moved to permanent UTC-6 in 2026, but
REM  Windows' "Mountain Time (US & Canada)" may still use the old rules
REM  (UTC-7 in winter). Option 2 uses Windows' Saskatchewan zone, which is
REM  permanent UTC-6 - the same as Alberta's real time now.
REM ---------------------------------------------------------------------------

set "BACKUP=%LOCALAPPDATA%\KitsuNexus-timezone-backup.txt"

:menu
cls
for /f "delims=" %%Z in ('tzutil /g') do set "CURRENT=%%Z"
echo ================================================================
echo   KitsuNexus - Alberta time zone test
echo ================================================================
echo   Current Windows time zone : %CURRENT%
call :showtime
if exist "%BACKUP%" (
  set /p SAVED=<"%BACKUP%"
  call echo   Saved original zone       : %%SAVED%%
) else (
  echo   Saved original zone       : ^(none yet - saved on first change^)
)
echo.
echo   1^) Alberta - Windows Mountain Time (US and Canada)   [old rules, UTC-7 now]
echo   2^) Alberta - real 2026 time, permanent UTC-6        [Saskatchewan zone]
echo   3^) Restore my original time zone
echo   4^) Refresh
echo   5^) Exit
echo.
set "CHOICE="
set /p "CHOICE=Pick 1-5: "
if "%CHOICE%"=="1" call :settz "Mountain Standard Time" & goto done
if "%CHOICE%"=="2" call :settz "Canada Central Standard Time" & goto done
if "%CHOICE%"=="3" call :restore & goto done
if "%CHOICE%"=="4" goto menu
if "%CHOICE%"=="5" goto :eof
goto menu

:done
echo.
echo   In KitsuNexus: Settings -^> Clock ^& timezone -^> "Re-sync with Windows"
echo   (or wait up to 5 minutes). The rail clock, chatbox {time} and the
echo   OSC avatar clock should then match the Windows taskbar clock.
echo.
pause
goto menu

:settz
REM Save the original zone once, so repeated tests never overwrite it.
if not exist "%BACKUP%" (
  >"%BACKUP%" echo %CURRENT%
  echo   Saved your original time zone: %CURRENT%
)
tzutil /s "%~1"
if errorlevel 1 (
  echo.
  echo   Could not change the time zone. Right-click this file and choose
  echo   "Run as administrator", then try again.
  exit /b 1
)
echo   Time zone set to: %~1
call :showtime
call :autowarn
exit /b 0

:restore
if not exist "%BACKUP%" (
  echo   Nothing to restore - the time zone was never changed by this script.
  exit /b 0
)
set /p SAVED=<"%BACKUP%"
tzutil /s "%SAVED%"
if errorlevel 1 (
  echo   Could not restore "%SAVED%". Run this file as administrator and try again.
  exit /b 1
)
del "%BACKUP%" >nul 2>&1
echo   Restored your original time zone: %SAVED%
call :showtime
exit /b 0

:showtime
REM A fresh PowerShell each time, so the offset reflects the zone just set.
set "OFFSET=?"
set "NOW=?"
for /f "delims=" %%O in ('powershell -NoProfile -Command "[System.TimeZoneInfo]::Local.GetUtcOffset([DateTime]::UtcNow).ToString()"') do set "OFFSET=%%O"
for /f "delims=" %%T in ('powershell -NoProfile -Command "Get-Date -Format yyyy-MM-dd_HH:mm:ss"') do set "NOW=%%T"
echo   Local time now            : %NOW%   (UTC offset %OFFSET%)
exit /b 0

:autowarn
REM If "Set time zone automatically" is on, Windows may switch it back by itself.
for /f "tokens=3" %%A in ('reg query "HKLM\SYSTEM\CurrentControlSet\Services\tzautoupdate" /v Start 2^>nul ^| find "Start"') do (
  if /i "%%A"=="0x3" (
    echo.
    echo   Note: if Windows Settings -^> Time ^& language -^> "Set time zone
    echo   automatically" is ON, Windows may change it back on its own.
    echo   Turn it off while testing.
  )
)
exit /b 0
