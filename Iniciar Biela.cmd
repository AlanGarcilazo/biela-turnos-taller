@echo off
setlocal
cd /d "%~dp0"
where docker >nul 2>nul
if errorlevel 1 goto :nodocker
docker info >nul 2>nul
if errorlevel 1 goto :nodocker
if not exist "web\out\index.html" goto :nobuild
if not exist ".env" (
  powershell -NoProfile -Command "$a=[guid]::NewGuid().ToString('N')+[guid]::NewGuid().ToString('N'); $b=[guid]::NewGuid().ToString('N')+[guid]::NewGuid().ToString('N'); $rows=[string[]]@(('BIELA_DB_PASSWORD='+$a),('BIELA_WP_PASSWORD='+$b)); [IO.File]::WriteAllLines((Join-Path (Get-Location) '.env'),$rows)"
  if errorlevel 1 goto :failed
)
docker compose up -d
if errorlevel 1 goto :failed
powershell -NoProfile -Command "$url='http://127.0.0.1:8094/api/estado'; for($attempt=0;$attempt -lt 45;$attempt++){try{if((Invoke-RestMethod -TimeoutSec 3 $url).database -eq 'ok'){exit 0}}catch{} Start-Sleep -Seconds 2}; exit 1"
if errorlevel 1 goto :failed
start "" "http://127.0.0.1:8094/"
exit /b 0
:nodocker
echo Instala Docker Desktop con contenedores Linux y abrilo antes de iniciar Biela.
goto :failed
:nobuild
echo Usa el paquete Biela-Taller.zip de GitHub o compila primero la interfaz.
:failed
pause
exit /b 1
