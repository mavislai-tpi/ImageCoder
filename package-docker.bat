@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0package-docker.ps1"
set "PACKAGE_EXIT_CODE=%ERRORLEVEL%"
echo.
if not "%PACKAGE_EXIT_CODE%"=="0" echo Packaging failed. Read the error above.
pause
exit /b %PACKAGE_EXIT_CODE%
