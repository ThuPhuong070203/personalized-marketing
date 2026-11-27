@echo off
title Personalized Marketing Launcher
echo ========================================================
echo   KHOI DONG HE THONG PERSONALIZED MARKETING
echo ========================================================
echo.

cd /d "%~dp0"

echo [1/2] Dang khoi dong Backend FastAPI (Port 8000)...
start "Backend - FastAPI" cmd /k "cd /d %~dp0 && python -m uvicorn backend.app.main:app --reload --port 8000"

echo [2/2] Dang khoi dong Frontend React (Port 5173)...
start "Frontend - Vite" cmd /k "cd /d %~dp0\frontend && npm run dev"

echo.
echo ========================================================
echo  He thong dang khoi dong trong 2 cua so rieng biet!
echo  - Backend API : http://localhost:8000/docs
echo  - Frontend Web: http://localhost:5173
echo ========================================================
echo.
timeout /t 4 >nul
start http://localhost:5173

