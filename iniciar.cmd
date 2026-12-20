@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Falta o Node.js. Instale a versao 24 ou mais nova em https://nodejs.org e abra este arquivo de novo.
  start "" https://nodejs.org
  pause
  exit /b 1
)
for /f "tokens=1 delims=v." %%v in ('node -v') do set NODE_MAIOR=%%v
if %NODE_MAIOR% LSS 24 (
  echo Este jogo precisa do Node.js 24 ou mais novo. O seu e:
  node -v
  start "" https://nodejs.org
  pause
  exit /b 1
)
if not exist "banco\jogo.db" (
  echo Criando a partida pela primeira vez...
  node --no-warnings banco/semear.mjs
)
start "" http://localhost:4810
node --no-warnings servidor/index.mjs
pause
