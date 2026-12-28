@echo off
REM Launches the Trading Journal server in the background (minimized) and opens the browser.
cd /d "%~dp0"

REM If the server is already running, just open the browser.
netstat -ano | findstr /R /C:":3456 .*LISTENING" >nul
if %errorlevel%==0 goto open

REM First run: install + build if needed.
if not exist "node_modules" call npm install
if not exist "dist\index.html" call npm run build

start "Trading Journal Server" /min cmd /c "npm start"

REM Wait for server to come up (max ~20s).
for /l %%i in (1,1,20) do (
  timeout /t 1 /nobreak >nul
  netstat -ano | findstr /R /C:":3456 .*LISTENING" >nul && goto open
)

:open
start "" "http://localhost:3456"
exit
