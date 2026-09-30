@echo off
echo ============================================================
echo   Starting NeuroDesk FastAPI Backend (Snapdragon AI Engine)
echo ============================================================
cd backend
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
pause
