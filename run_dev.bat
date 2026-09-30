@echo off
echo ============================================================
echo   NeuroDesk: On-Device Context-Aware AI Workspace
echo   Optimized for Snapdragon-Powered HP PCs
echo ============================================================
echo Starting Backend (FastAPI on http://127.0.0.1:8000)...
start "NeuroDesk Backend (FastAPI)" cmd /k "cd /d %~dp0backend && python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000"

echo Waiting 3 seconds for backend initialization...
timeout /t 3 /nobreak >nul

echo Starting Frontend (Next.js on http://localhost:3000)...
start "NeuroDesk Frontend (Next.js)" cmd /k "cd /d %~dp0frontend && npm run dev"

echo ============================================================
echo NeuroDesk is launching!
echo Backend:  http://127.0.0.1:8000
echo Frontend: http://localhost:3000
echo ============================================================
