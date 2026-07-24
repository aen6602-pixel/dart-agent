@echo off
chcp 65001 >nul
title Martin's Bullseye - 사내 공유 방화벽 열기
:: 관리자 권한 확인, 아니면 관리자로 다시 실행
net session >nul 2>&1
if %errorlevel% neq 0 (
  powershell -Command "Start-Process '%~f0' -Verb RunAs"
  exit /b
)
echo.
echo  동료가 이 PC의 Martin's Bullseye에 접속할 수 있도록
echo  방화벽에서 7799 포트를 엽니다. (사내망 한정 권장)
echo.
netsh advfirewall firewall delete rule name="DART Agent 7799" >nul 2>&1
netsh advfirewall firewall add rule name="DART Agent 7799" dir=in action=allow protocol=TCP localport=7799 profile=domain,private
echo.
echo  완료되었습니다. 이제 DART_조사_에이전트.bat 를 실행하면
echo  검은 창에 표시되는 사내 주소를 동료에게 알려주세요.
echo.
pause
