@echo off
rem One-click: build only the portable Windows .exe (for quick testing).
rem Output: dist\<App>-Portable-<version>-x64.exe
call "%~dp0build-windows.bat" portable
