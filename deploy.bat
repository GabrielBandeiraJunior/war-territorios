@echo off
setlocal
cd /d "%~dp0"
title Deploy WAR - Cloudflare

rem Versao mostrada no site = ultima tag do git (ex.: v1.28.1 -> 1.28.1)
set "WAR_SITE_VERSION="
for /f "delims=" %%v in ('git describe --tags --abbrev^=0 2^>nul') do set "WAR_SITE_VERSION=%%v"
if defined WAR_SITE_VERSION set "WAR_SITE_VERSION=%WAR_SITE_VERSION:v=%"
echo Versao: %WAR_SITE_VERSION%

echo.
echo === Atualizando dependencias ===
call npm install --no-audit --no-fund
if errorlevel 1 goto erro

echo.
echo === Enviando para o Cloudflare ===
call npm run deploy
if errorlevel 1 goto erro

echo.
echo Deploy concluido (v%WAR_SITE_VERSION%): https://war-territorios.gbrlbjor.workers.dev
goto fim

:erro
echo.
echo ERRO no deploy. Se pedir login, rode: npx wrangler login

:fim
echo.
pause
