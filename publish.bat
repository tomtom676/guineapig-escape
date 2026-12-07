@echo off
rem ===================================================================
rem  publish.bat - uploads your latest changes to GitHub (the online game
rem  updates 1-2 minutes later). Run setup-github.bat once before this.
rem ===================================================================
cd /d "%~dp0"
set "PATH=%PATH%;C:\Program Files\Git\cmd;C:\Program Files\GitHub CLI;%LOCALAPPDATA%\Programs\Git\cmd"
git add -A
git commit -m "Update the game" || echo (nothing new to upload)
git push || (echo Upload failed - see the message above. & pause & exit /b 1)
echo.
echo Uploaded! The online game updates in 1-2 minutes.
pause
