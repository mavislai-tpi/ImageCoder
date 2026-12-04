@echo off
cd /d "%~dp0"

:: Check for Node.js
node -v >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed.
    echo Please download and install it from https://nodejs.org/
    pause
    exit
)

echo [OK] Node.js found.

:: Install dependencies if needed
if not exist "node_modules" (
    echo [INFO] Installing dependencies...
    call npm install
)

echo [INFO] Starting ImageCoder...
echo [INFO] Opening http://localhost:5173/launch...

:: Open browser
start http://localhost:5173/launch

:: Start Server
call npm run dev
pause
