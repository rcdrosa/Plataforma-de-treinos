@echo off
rem Roda o Yarn do projeto (Yarn PnP) com cache e binarios FORA do Google Drive.
rem Uso: terra install | terra run dev | terra run build | terra run test:all | terra run typecheck
rem Tudo o que fica em %LOCALAPPDATA%\terra pode ser apagado: preparar-pc.bat recria.
setlocal
set "TERRA_DIR=%LOCALAPPDATA%\terra"
set "YARN_GLOBAL_FOLDER=%TERRA_DIR%\yarn"
set "YARN_PNP_UNPLUGGED_FOLDER=%TERRA_DIR%\unplugged"
set "YARN_INSTALL_STATE_PATH=%TERRA_DIR%\install-state.gz"
set "TERRA_WORKERD_CACHE=%TERRA_DIR%\workerd"
rem O caminho TEM de conter node_modules\.vite: com outro nome o Vite quebra (testado)
set "TERRA_VITE_CACHE=%TERRA_DIR%\vite\node_modules\.vite"
set "YARN_ENABLE_TELEMETRY=0"
set "YARN_IGNORE_PATH=1"
if not exist "%TERRA_DIR%\yarn-cli\node_modules\@yarnpkg\cli-dist\bin\yarn.js" (
  echo O Yarn ainda nao foi preparado neste computador. Rode preparar-pc.bat uma vez.
  exit /b 1
)
node "%TERRA_DIR%\yarn-cli\node_modules\@yarnpkg\cli-dist\bin\yarn.js" %*
exit /b %ERRORLEVEL%
