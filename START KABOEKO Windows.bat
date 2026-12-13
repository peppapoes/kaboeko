@echo off
title Kaboeko
cd /d "%~dp0"

REM 1. Is Node.js geinstalleerd?
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js is niet geinstalleerd.
  echo  Installeer het via https://nodejs.org ^(de LTS-versie^) en probeer opnieuw.
  echo.
  pause
  exit /b
)

REM 2. Eerste keer: packages installeren
if not exist "node_modules" (
  echo  Eerste keer: het spel wordt geinstalleerd. Dit kan een paar minuten duren...
  call npm install
)

REM 3. Geen build? Dan zelf bouwen
if not exist "dist\index.html" (
  echo  Het spel wordt klaargezet...
  call npm run build
)

REM 4. Server starten (geminimaliseerd venster)
echo  Het spel start...
start "Kaboeko server - NIET SLUITEN" /min cmd /c "npm run preview -- --port 8080 --strictPort"

REM 5. Wachten tot de server antwoordt (max 30 seconden)
set /a pogingen=0
:wacht
timeout /t 1 /nobreak >nul
curl -s -o nul http://localhost:8080 && goto klaar
set /a pogingen+=1
if %pogingen% lss 30 goto wacht
echo  Het spel start niet. Herstart de laptop en probeer opnieuw.
pause
exit /b

:klaar
REM 6. Chrome zoeken, anders Edge
set "BROWSER="
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "BROWSER=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not defined BROWSER if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" set "BROWSER=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not defined BROWSER if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" set "BROWSER=%LocalAppData%\Google\Chrome\Application\chrome.exe"
if not defined BROWSER set "BROWSER=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"

REM 7. Spel openen in kiosk-modus
start "" "%BROWSER%" --kiosk http://localhost:8080 --user-data-dir="%~dp0chrome-profiel" --autoplay-policy=no-user-gesture-required --no-first-run --disable-pinch --overscroll-history-navigation=0 --disable-session-crashed-bubble --noerrdialogs
exit