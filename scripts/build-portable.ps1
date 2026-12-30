# Builds a portable, self-contained Windows zip of the Trading Journal.
# Usage:  powershell -ExecutionPolicy Bypass -File scripts\build-portable.ps1
$ErrorActionPreference = 'Stop'
$root    = Split-Path -Parent $PSScriptRoot
$nodeVer = (node -v).Trim()             # bundle the same Node version used locally
$rel     = Join-Path $root 'release'
$name    = 'TradingJournal-Portable'
$stage   = Join-Path $rel $name
$zip     = Join-Path $rel "$name.zip"
$cache   = Join-Path $rel '.cache'   # legacy, removed on cleanup

Set-Location $root
Write-Host "==> Building frontend"
npm run build
if ($LASTEXITCODE) { throw 'build failed' }

Write-Host "==> Preparing staging folder"
if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
if (Test-Path $zip)   { Remove-Item $zip -Force }
New-Item -ItemType Directory -Force $stage | Out-Null
foreach ($d in 'dist','server','shared','integrations','assets') { if (Test-Path $d) { Copy-Item $d (Join-Path $stage $d) -Recurse } }
Copy-Item package.json, package-lock.json $stage

Write-Host "==> Installing production dependencies only"
Push-Location $stage
npm ci --omit=dev --no-audit --no-fund
if ($LASTEXITCODE) { throw 'npm ci failed' }
Remove-Item package-lock.json
Pop-Location

Write-Host "==> Fetching portable Node $nodeVer"
# Uses the locally installed node.exe (official Windows x64 build) as the portable runtime.
$localNode = (Get-Command node).Source
New-Item -ItemType Directory (Join-Path $stage 'node') | Out-Null
Copy-Item $localNode (Join-Path $stage 'node\node.exe')
$lic = Join-Path (Split-Path $localNode) 'LICENSE'
if (Test-Path $lic) { Copy-Item $lic (Join-Path $stage 'node\LICENSE') }

Write-Host "==> Writing launchers"
$launcher = @'
@echo off
title Trading Journal Launcher
cd /d "%~dp0"
if "%PORT%"=="" set PORT=3456

netstat -ano | findstr /R /C:":%PORT% .*LISTENING" >nul
if %errorlevel%==0 goto open

if not exist "node\node.exe" (
  echo ERROR: node\node.exe is missing. Please re-extract the full zip.
  pause
  exit /b 1
)

start "Trading Journal Server (close to stop)" /min "%~dp0node\node.exe" --no-warnings "%~dp0server\index.mjs"

for /l %%i in (1,1,30) do (
  timeout /t 1 /nobreak >nul
  netstat -ano | findstr /R /C:":%PORT% .*LISTENING" >nul && goto open
)
echo The server did not start. Check the minimized "Trading Journal Server" window for errors.
pause
exit /b 1

:open
start "" "http://localhost:%PORT%"
exit
'@
Set-Content (Join-Path $stage 'Start Trading Journal.bat') $launcher -Encoding Ascii

$shortcut = @'
@echo off
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$d=[Environment]::GetFolderPath('Desktop'); $s=(New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $d 'Trading Journal.lnk')); $s.TargetPath='%~dp0Start Trading Journal.bat'; $s.WorkingDirectory='%~dp0'; $s.WindowStyle=7; $s.IconLocation='%~dp0assets\journal.ico,0'; $s.Save()"
echo Desktop shortcut "Trading Journal" created.
pause
'@
Set-Content (Join-Path $stage 'Create Desktop Shortcut.bat') $shortcut -Encoding Ascii

$readme = @'
TRADING JOURNAL - PORTABLE (Windows 10/11, 64-bit)
==================================================
Runs 100% offline on your PC. No installation, no IDE, no internet needed.

FIRST TIME
 1. Right-click the zip > Properties > tick "Unblock" > OK  (avoids Windows warnings)
 2. Extract the zip to a permanent place, e.g. Documents\TradingJournal
    (do NOT run it from inside the zip)
 3. Double-click "Create Desktop Shortcut.bat"  (optional, one time)

DAILY USE
 - Double-click "Start Trading Journal.bat" (or the desktop icon).
   Your browser opens at http://localhost:3456
 - A minimized window "Trading Journal Server" appears on the taskbar.
   Close it to stop the journal.

YOUR DATA
 - Everything is saved in the "data" folder (created on first run).
 - Back up that folder regularly. To upgrade to a new version,
   copy your "data" folder into the new extracted folder.

TROUBLESHOOTING
 - "Windows protected your PC": click More info > Run anyway.
 - Nothing opens: open the minimized server window to see the error.
 - MT5 / cTrader sync files are in the "integrations" folder.
'@
Set-Content (Join-Path $stage 'READ ME FIRST.txt') $readme -Encoding Ascii

Write-Host "==> Zipping"
if (Test-Path $zip) { Remove-Item $zip -Force }
tar.exe -a -c -f $zip -C $rel $name
if ($LASTEXITCODE) { throw 'zip failed' }

Write-Host "==> Cleaning up staging folder"
Remove-Item $stage -Recurse -Force
if (Test-Path $cache) { Remove-Item $cache -Recurse -Force }
Write-Host ("Done: {0} ({1:N1} MB)" -f $zip, ((Get-Item $zip).Length / 1MB))
