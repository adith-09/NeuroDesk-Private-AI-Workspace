@echo off
setlocal enabledelayedexpansion

echo =====================================================================
echo  NeuroDesk - Automated GitHub Setup & Push Script
echo =====================================================================
echo.

:: Check if git is installed
where git >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Git is not installed or not in PATH.
    echo Please install Git from https://git-scm.com/
    pause
    exit /b 1
)

:: Check if repo is already initialized
if not exist ".git" (
    echo [*] Initializing Git repository...
    git init
    git branch -M main
)

:: Stage files
echo [*] Staging all project files (honoring .gitignore)...
git add .

:: Commit
echo [*] Committing files...
git commit -m "feat: Initial commit of NeuroDesk - On-Device AI Workspace for Snapdragon HP PCs"

echo.
echo =====================================================================
echo  Step 2: Connect to your GitHub Remote Repository
echo =====================================================================
echo  1. Go to https://github.com/new and create a new repository (e.g. NeuroDesk)
echo  2. Copy the HTTPS or SSH repository URL
echo     Example: https://github.com/your-username/NeuroDesk.git
echo =====================================================================
echo.

set /p REPO_URL="Enter your GitHub Repository URL (or press Enter to skip push): "

if "%REPO_URL%"=="" (
    echo.
    echo [*] Skipped pushing to remote. Your local commit is saved!
    echo To push later, run:
    echo   git remote add origin YOUR_GITHUB_URL
    echo   git push -u origin main
    echo.
    pause
    exit /b 0
)

:: Check if origin already exists
git remote remove origin >nul 2>nul
git remote add origin %REPO_URL%

echo.
echo [*] Pushing to GitHub (main branch)...
git push -u origin main

if %errorlevel% equ 0 (
    echo.
    echo =====================================================================
    echo  SUCCESS! NeuroDesk is now live on GitHub!
    echo =====================================================================
) else (
    echo.
    echo [NOTE] If git push asked for credentials or failed:
    echo 1. Ensure you have created the repository on GitHub.
    echo 2. Run: git push -u origin main
)

echo.
pause
