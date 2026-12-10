@echo off
echo ============================================================
echo   Starting NeuroDesk FastAPI Backend
echo   (needs Ollama running: open the Ollama app or run "ollama serve")
echo ============================================================
cd /d %~dp0backend
python -m uvicorn main:app --host 127.0.0.1 --port 8000
pause
