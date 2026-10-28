@echo off
title CodeCouncil Launcher
cd /d "%~dp0"

echo ========================================
echo   CodeCouncil - one-click launcher
echo ========================================

REM ---------- Backend setup ----------
if not exist ".venv\Scripts\python.exe" (
    echo [setup] Creating Python virtual environment...
    py -m venv .venv || goto :error
    call .venv\Scripts\activate.bat
    echo [setup] Installing backend dependencies...
    pip install -r backend\requirements.txt || goto :error
) else (
    call .venv\Scripts\activate.bat
)

if not exist ".env" (
    if exist ".env.example" (
        echo [setup] Creating .env from .env.example...
        copy .env.example .env >nul
        echo [setup] WARNING: add your GEMINI_API_KEY to .env!
    )
)

REM ---------- Frontend setup ----------
if not exist "frontend\node_modules" (
    echo [setup] Installing frontend dependencies...
    pushd frontend
    call npm install
    popd
)

REM ---------- Launch ----------
if not exist ".venv\Scripts\uvicorn.exe" (
    echo [error] uvicorn not installed - backend setup failed. Check messages above.
    pause
    exit /b 1
)

echo [run] Starting backend on http://localhost:8000 ...
start "CodeCouncil Backend" cmd /k "cd /d %~dp0backend && ..\.venv\Scripts\uvicorn.exe api.main:app --reload --port 8000"

timeout /t 3 /nobreak >nul

echo [run] Starting frontend on http://localhost:5173 ...
start "CodeCouncil Frontend" cmd /k "cd frontend && npm run dev"

timeout /t 5 /nobreak >nul
start http://localhost:5173

echo.
echo Both servers launched in separate windows.
echo Close those windows (or press Ctrl+C in them) to stop.
pause
exit /b 0

:error
echo.
echo [error] Setup failed - see messages above.
pause
exit /b 1
