# KTS 원클릭 auto_watch (434 · 2026-12-07 개편)
# 10분마다 git pull → 결과 보고서(CLAUDE_RESULT_*)가 없는 가장 최근 지시서_*.md 1건을 골라 /전체실행 으로 넘긴다.
# 옛 CLAUDE_TASK_*.md 도 계속 본다(연결 파일 호환). 같은 지시서는 한 번만 실행한다(.claude/auto_watch_done.txt).
# 실행: powershell -ExecutionPolicy Bypass -File tools\auto_watch.ps1   (멈추기: Ctrl+C)
param([int]$Minutes = 10)
$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
$doneFile = Join-Path $root '.claude\auto_watch_done.txt'
if (-not (Test-Path $doneFile)) { New-Item -ItemType File $doneFile | Out-Null }

function Get-Pending {
  $done = Get-Content $doneFile -Encoding UTF8 -ErrorAction SilentlyContinue
  $results = Get-ChildItem $root -Filter 'CLAUDE_RESULT_*.md' | ForEach-Object { $_.BaseName }
  $tasks = @(Get-ChildItem $root -Filter '지시서_*.md') + @(Get-ChildItem $root -Filter 'CLAUDE_TASK_*.md')
  $tasks | Where-Object {
    $m = [regex]::Match($_.BaseName, '(\d{8})_(.+)$')
    if (-not $m.Success) { return $false }
    $date = $m.Groups[1].Value; $tag = $m.Groups[2].Value
    $hasResult = $results | Where-Object { $_ -like "CLAUDE_RESULT_${date}_*" -and ($_ -like "*$tag*" -or $tag -like "*$($_.Split('_')[-1])*") }
    (-not $hasResult) -and ($done -notcontains $_.Name)
  } | Sort-Object { [regex]::Match($_.BaseName, '\d{8}').Value }, LastWriteTime | Select-Object -Last 1
}

while ($true) {
  git pull --rebase origin main | Out-Host
  $next = Get-Pending
  if ($next) {
    Write-Host "[auto_watch] 실행: $($next.Name)"
    Add-Content $doneFile $next.Name -Encoding UTF8
    claude -p "/전체실행 $($next.Name)" --allowedTools "Bash,Read,Write,Edit,Glob,Grep,Task,mcp__playwright__*"
  } else {
    Write-Host "[auto_watch] $(Get-Date -Format 'HH:mm') 새 지시서 없음"
  }
  Start-Sleep -Seconds ($Minutes * 60)
}
