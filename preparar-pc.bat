@echo off
rem Rode UMA vez em cada computador (casa, laptop, trabalho), dentro da pasta do projeto no Google Drive.
rem Instala o Yarn e as dependencias em %LOCALAPPDATA%\terra (fora do Drive, recriavel). Nao cria node_modules.
setlocal
set "TERRA_DIR=%LOCALAPPDATA%\terra"
if not exist "%TERRA_DIR%" mkdir "%TERRA_DIR%"
if not exist "%TERRA_DIR%\yarn-cli\node_modules\@yarnpkg\cli-dist\bin\yarn.js" (
  call npm install --prefix "%TERRA_DIR%\yarn-cli" --no-audit --no-fund @yarnpkg/cli-dist@4.19.0
  if errorlevel 1 exit /b 1
)
call "%~dp0terra.bat" install
exit /b %ERRORLEVEL%
