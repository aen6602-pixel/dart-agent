@echo off
chcp 65001 >nul
title Martin's Bullseye - 서버 종료
echo.
echo  포트 7799 에서 실행 중인 서버를 종료합니다...
set "found="
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :7799 ^| findstr LISTENING') do (
  taskkill /f /pid %%a >nul 2>&1
  set "found=1"
)
if defined found (echo  종료 완료. 이제 DART_조사_에이전트.bat 를 다시 실행하세요.) else (echo  포트 7799 에서 실행 중인 서버가 없습니다.)
echo.
pause
