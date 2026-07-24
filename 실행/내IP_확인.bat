@echo off
chcp 65001 >nul
title Martin's Bullseye - 내 사내 IP 확인
echo.
echo  이 PC의 IPv4 주소입니다. 동료에게는 아래 주소로
echo  http://(주소):7799  형태로 알려주세요. (localhost 아님!)
echo  ------------------------------------------------------------
ipconfig | findstr /C:"IPv4"
echo  ------------------------------------------------------------
echo  예) IPv4 주소가 192.168.0.23 이면  ->  http://192.168.0.23:7799
echo.
pause
