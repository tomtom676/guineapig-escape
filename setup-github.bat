@echo off
setlocal EnableDelayedExpansion
rem ===================================================================
rem  setup-github.bat - one-time setup: puts Guineapig Escape on GitHub
rem    1. installs Git and the GitHub CLI (winget)
rem    2. makes an SSH key and signs you in to GitHub (one-time code)
rem    3. creates the repository guineapig-escape, uploads the game
rem       and turns on GitHub Pages
rem  Double-click it. Later, to upload changes, use publish.bat.
rem ===================================================================
cd /d "%~dp0"
set "REPO=guineapig-escape"
set "PATH=%PATH%;C:\Program Files\Git\cmd;C:\Program Files\GitHub CLI;%LOCALAPPDATA%\Programs\Git\cmd"

echo.
echo === 1/5  Installing Git and the GitHub CLI ===
where winget >nul 2>nul || (echo winget is missing - install "App Installer" from the Microsoft Store, then run this again. & goto :fail)
where git >nul 2>nul || winget install --id Git.Git -e --source winget --accept-package-agreements --accept-source-agreements
where gh  >nul 2>nul || winget install --id GitHub.cli -e --source winget --accept-package-agreements --accept-source-agreements
where git >nul 2>nul || (echo Git did not install. & goto :fail)
where gh  >nul 2>nul || (echo The GitHub CLI did not install. & goto :fail)

echo.
echo === 2/5  SSH key ===
if not exist "%USERPROFILE%\.ssh" mkdir "%USERPROFILE%\.ssh"
if exist "%USERPROFILE%\.ssh\id_ed25519.pub" (
  echo You already have an SSH key - using it.
) else (
  ssh-keygen -t ed25519 -N "" -C "%USERNAME%@%COMPUTERNAME%" -f "%USERPROFILE%\.ssh\id_ed25519" || goto :fail
)
findstr /c:"github.com" "%USERPROFILE%\.ssh\known_hosts" >nul 2>nul || ssh-keyscan -t ed25519 github.com >> "%USERPROFILE%\.ssh\known_hosts" 2>nul

echo.
echo === 3/5  Signing in to GitHub ===
gh auth status >nul 2>nul
if errorlevel 1 (
  echo A browser opens: sign in to GitHub and type in the one-time code shown below.
  gh auth login --hostname github.com --git-protocol ssh --web --skip-ssh-key --scopes admin:public_key || goto :fail
)
gh ssh-key add "%USERPROFILE%\.ssh\id_ed25519.pub" --title "%COMPUTERNAME% (Guineapig Escape)" >nul 2>nul
for /f "delims=" %%i in ('gh api user --jq .login') do set "GHUSER=%%i"
for /f "delims=" %%i in ('gh api user --jq .id') do set "GHID=%%i"
if "!GHUSER!"=="" (echo Could not read your GitHub name. & goto :fail)
echo Signed in as !GHUSER!

echo.
echo === 4/5  Uploading the game ===
if not exist ".gitignore" (
  > .gitignore echo .claude/
  >> .gitignore echo .vs/
  >> .gitignore echo Claude outputs/
  >> .gitignore echo *-1.js
  >> .gitignore echo *.bat
)
if not exist ".git" git init -b main >nul
git config user.name "!GHUSER!"
git config user.email "!GHID!+!GHUSER!@users.noreply.github.com"
git add -A
git commit -m "Guineapig Escape" >nul 2>nul
gh repo view "!GHUSER!/%REPO%" >nul 2>nul
if errorlevel 1 (
  gh repo create "%REPO%" --public --source . --remote origin --push || goto :fail
) else (
  git remote get-url origin >nul 2>nul || git remote add origin "git@github.com:!GHUSER!/%REPO%.git"
  git push -u origin main || goto :fail
)

echo.
echo === 5/5  Turning on GitHub Pages ===
gh api -X POST "repos/!GHUSER!/%REPO%/pages" -f "source[branch]=main" -f "source[path]=/" >nul 2>nul
echo.
echo ================================================================
echo  Done. In 1-2 minutes the game is online at:
echo    https://!GHUSER!.github.io/%REPO%/
echo  (Upload changes later with publish.bat.)
echo ================================================================
echo.
pause
exit /b 0

:fail
echo.
echo Something went wrong - see the message above. You can run this again.
pause
exit /b 1
