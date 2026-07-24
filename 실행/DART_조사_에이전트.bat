@echo off
chcp 65001 >nul
title Martin's Bullseye
set NODE_OPTIONS=--use-system-ca
cd /d "%~dp0.."
echo.
echo  Martin's Bullseye를 시작합니다...
echo  브라우저가 자동으로 열립니다. (이 검은 창은 닫지 마세요)
echo.
start "" http://localhost:7799
node server.mjs
pause
