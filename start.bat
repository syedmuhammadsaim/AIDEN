@echo off
cd /d "%~dp0"

echo Starting AIDEN development server...
start "AIDEN Dev Server" cmd /k "npm run dev"

echo Waiting for the server to start...
timeout /t 6 /nobreak >nul

echo Opening AIDEN in Chrome...
start "" chrome "http://127.0.0.1:5173/"

exit /b 0