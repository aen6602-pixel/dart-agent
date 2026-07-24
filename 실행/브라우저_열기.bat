@echo off
chcp 65001 >nul
:: 서버는 이미 백그라운드(자동 시작)로 떠 있다고 가정하고, 브라우저만 연다.
:: (자동 시작을 안 켰다면 DART_조사_에이전트.bat 를 대신 실행하세요.)
start "" http://localhost:7799
