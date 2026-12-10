@echo off
chcp 65001 >nul
rem 지니 코드 켜기 (2026-12-10) — 검은 창은 스치고, 파워셸 창에서 claude 가 돕니다
cd /d "%~dp0"
start "" powershell -NoProfile -ExecutionPolicy Bypass -File "tools\지니_코드_켜기.ps1"
exit /b
