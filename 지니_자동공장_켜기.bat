@echo off
chcp 65001 >nul
title 지니 자동공장
cd /d "%USERPROFILE%\OneDrive\바탕 화면\KTS_작업실\oneclick"
if not exist ".claude\webhook_secret.txt" (
  powershell -NoProfile -Command "[guid]::NewGuid().ToString('N') | Set-Content -NoNewline -Encoding UTF8 '.claude\webhook_secret.txt'"
  echo [안내] 새 secret 을 만들었습니다: .claude\webhook_secret.txt  (GitHub Webhook 설정에 그대로 붙여넣으세요)
)
start "KTS 웹훅" /min powershell -NoProfile -ExecutionPolicy Bypass -File "tools\KTS_Webhook.ps1"
where cloudflared >nul 2>nul && (start "KTS 터널" /min cloudflared tunnel --url http://127.0.0.1:8790 --no-autoupdate) || echo [안내] cloudflared 가 없습니다 — winget install Cloudflare.cloudflared 로 한 번 설치하세요(그 전엔 10분 감시만 돕니다).
start "KTS 감시(안전망)" /min powershell -NoProfile -ExecutionPolicy Bypass -File "tools\auto_watch.ps1" -Minutes 10
echo 켜졌습니다. 터널 주소는 'KTS 터널' 창에 나옵니다(https://____.trycloudflare.com).
