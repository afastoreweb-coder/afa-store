
@echo off
title iStore LK Website
cd /d "%~dp0"

echo.
echo ========================================
echo        iStore LK Website
echo ========================================
echo.

if not exist "package.json" (
    echo ERROR: package.json was not found.
    echo Please keep this file beside package.json.
    echo.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo Installing project dependencies...
    call npm install
    if errorlevel 1 (
        echo.
        echo Installation failed.
        pause
        exit /b 1
    )
)

echo Starting iStore LK...
echo.
call npm run dev

echo.
echo Website server stopped.
pause
