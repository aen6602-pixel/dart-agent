@echo off
chcp 65001 >nul
title Martin's Bullseye - 상시 가동 설정
:: 절전 해제·방화벽 변경에 관리자 권한이 필요 → 아니면 관리자 권한으로 다시 실행
net session >nul 2>&1
if %errorlevel% neq 0 (
  powershell -Command "Start-Process '%~f0' -Verb RunAs"
  exit /b
)
cd /d "%~dp0"

echo.
echo  ============================================================
echo    Martin's Bullseye - 사내 상시 가동 설정
echo  ============================================================
echo.
echo  [1/3] 전원 연결 시 절전/최대 절전 해제 (PC가 자도 접속이 유지되도록)
powercfg /change standby-timeout-ac 0
powercfg /change hibernate-timeout-ac 0

echo.
echo  [2/3] 사내 접속용 방화벽 7799 포트 열기 (사내망 한정)
netsh advfirewall firewall delete rule name="DART Agent 7799" >nul 2>&1
netsh advfirewall firewall add rule name="DART Agent 7799" dir=in action=allow protocol=TCP localport=7799 profile=domain,private >nul

echo.
echo  [3/3] 로그인 시 서버 자동 시작 등록 (검은 창 없이 백그라운드 실행)
schtasks /create /tn "DART Agent" /tr "wscript.exe \"%~dp0_server_hidden.vbs\"" /sc onlogon /f

echo.
echo  ============================================================
echo    완료! 다음 로그인부터 서버가 자동으로 켜집니다.
echo    지금 바로 켜려면 _server_hidden.vbs 를 더블클릭하세요.
echo    접속 주소: 브라우저_열기.bat 실행 또는 http://localhost:7799
echo  ------------------------------------------------------------
echo    자동 시작 해제: schtasks /delete /tn "DART Agent" /f
echo  ============================================================
echo.
pause
