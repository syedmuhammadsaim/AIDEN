@echo off
title AIDEN - Your Personal AI Assistant
cd /d "%~dp0"

echo.
echo     /\
echo    /  \
echo   / /\ \
echo  / ____ \
echo /_/    \_\
echo.
echo AIDEN - Your Personal AI Assistant
echo Starting development server...
echo.

start "AIDEN Dev Server" cmd /k "npm run dev -- --bypass-lock"

echo Waiting for the server to start...
timeout /t 6 /nobreak >nul

echo Opening AIDEN in Chrome...
start "" chrome "http://127.0.0.1:5173/"

exit /b 0