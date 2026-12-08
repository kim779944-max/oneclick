# 지니 코드 켜기 (443 · 2026-12-08) — 한글 경로에서도 깨지지 않게 PowerShell로 직접 연다
# 하는 일: oneclick 폴더로 이동 → git pull --ff-only → claude 시작
$ErrorActionPreference = 'Continue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$Host.UI.RawUI.WindowTitle = '지니 코드 켜기'
$repo = Join-Path $env:USERPROFILE 'OneDrive\바탕 화면\KTS_작업실\oneclick'
if (-not (Test-Path -LiteralPath $repo)) { $repo = Join-Path $env:USERPROFILE 'Desktop\KTS_작업실\oneclick' }
if (-not (Test-Path -LiteralPath $repo)) { Write-Host "[확인] oneclick 폴더를 찾지 못했습니다: $repo" -ForegroundColor Yellow; Read-Host '엔터를 누르면 닫힙니다'; exit 1 }
Set-Location -LiteralPath $repo
Write-Host '=== git pull ===' -ForegroundColor Cyan
git pull --ff-only
if ($LASTEXITCODE -ne 0) { Write-Host '[확인] git pull 이 바로 되지 않았습니다(내 변경과 겹침). 그대로 claude 를 켭니다 — 안에서 /이어하기 로 정리하세요.' -ForegroundColor Yellow }
Write-Host '=== claude 시작 ===' -ForegroundColor Cyan
claude
