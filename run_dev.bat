@echo off
setlocal
echo ============================================================
echo   NeuroDesk: Private, On-Device AI Workspace
echo ============================================================

REM ---- 1. Local AI engine (Ollama) -------------------------------------------
where ollama >nul 2>nul
if errorlevel 1 (
  if exist "%LOCALAPPDATA%\Programs\Ollama\ollama.exe" (
    set "PATH=%LOCALAPPDATA%\Programs\Ollama;%PATH%"
  ) else (
    echo [!] Ollama is not installed. Install it with:
    echo       winget install Ollama.Ollama
    echo     or download from https://ollama.com/download , then run this again.
    pause
    exit /b 1
  )
)

curl -s -o nul http://127.0.0.1:11434/api/version
if errorlevel 1 (
  echo Starting Ollama server...
  start "Ollama" /min ollama serve
  timeout /t 4 /nobreak >nul
)

echo Making sure the models are downloaded (first time: ~2.3 GB)...
ollama pull llama3.2:3b
ollama pull nomic-embed-text

REM ---- 2. Backend + frontend ---------------------------------------------------
echo Starting Backend (FastAPI on http://127.0.0.1:8000)...
start "NeuroDesk Backend (FastAPI)" cmd /k "cd /d %~dp0backend && python -m pip install -q -r requirements.txt && python -m uvicorn main:app --host 127.0.0.1 --port 8000"

timeout /t 4 /nobreak >nul

echo Starting Frontend (Next.js on http://localhost:3000)...
start "NeuroDesk Frontend (Next.js)" cmd /k "cd /d %~dp0frontend && (if not exist node_modules npm install) && npm run dev"

timeout /t 6 /nobreak >nul
start http://localhost:3000

echo ============================================================
echo NeuroDesk is launching!
echo   UI:       http://localhost:3000
echo   API docs: http://127.0.0.1:8000/docs
echo   Ollama:   http://127.0.0.1:11434
echo ============================================================
