@echo off
setlocal
cd /d "%~dp0"

if not exist "package.json" (
  echo ERRO: execute este arquivo na raiz do repositorio RPG TERRA.
  exit /b 2
)

where node >nul 2>nul
if errorlevel 1 (
  echo ERRO: Node.js nao foi encontrado no PATH.
  exit /b 3
)

where npm.cmd >nul 2>nul
if errorlevel 1 (
  echo ERRO: npm.cmd nao foi encontrado no PATH.
  exit /b 3
)

if not exist "node_modules\" (
  echo ERRO: node_modules nao existe.
  echo Execute primeiro: npm.cmd run install:ci
  exit /b 4
)

echo Iniciando RPG TERRA...
echo O endereco local sera exibido abaixo. O esperado e http://localhost:5173/
echo Use Ctrl+C para encerrar.
echo.
call npm.cmd run dev
set "RPG_TERRA_EXIT=%ERRORLEVEL%"

if not "%RPG_TERRA_EXIT%"=="0" (
  echo.
  echo ERRO: o servidor encerrou com codigo %RPG_TERRA_EXIT%.
)
exit /b %RPG_TERRA_EXIT%
