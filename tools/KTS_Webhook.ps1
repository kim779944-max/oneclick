# 설계: docs/471_PC자동실행기_설계.md §2-1 (그대로 + 시험 모드 -DryRun)
# 471 — GitHub push webhook 수신 → 지시서 1건 실행. 127.0.0.1 에만 연다.
param(
  [int]$Port = 8790,
  [string]$SecretFile = "$PSScriptRoot\..\.claude\webhook_secret.txt",
  [string]$Repo = "",           # 비우면 스크립트 위치의 상위 폴더
  [switch]$DryRun               # 시험용: claude 를 띄우지 않고(락만 잡음) done 에도 적지 않는다
)
$ErrorActionPreference = 'Continue'
$root = if ($Repo) { $Repo } else { Split-Path -Parent $PSScriptRoot }
Set-Location $root
$secret = (Get-Content -LiteralPath $SecretFile -Raw -Encoding UTF8).Trim()
$lock   = Join-Path $root '.claude\runner.lock'
$logDir = Join-Path $root '.claude\logs'; New-Item -ItemType Directory -Force $logDir | Out-Null
$done   = Join-Path $root '.claude\auto_watch_done.txt'
if (-not (Test-Path $done)) { New-Item -ItemType File $done | Out-Null }

function Write-Log($m) {
  $line = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')  $m"
  Add-Content -LiteralPath (Join-Path $logDir 'webhook.log') -Value $line -Encoding UTF8
  Write-Host $line
}

function Test-Signature([byte[]]$body, [string]$header) {
  if (-not $header -or -not $header.StartsWith('sha256=')) { return $false }
  $hmac = [System.Security.Cryptography.HMACSHA256]::new([Text.Encoding]::UTF8.GetBytes($secret))
  $calc = 'sha256=' + ([BitConverter]::ToString($hmac.ComputeHash($body)) -replace '-', '').ToLower()
  # 길이 같은 두 문자열을 상수 시간에 가깝게 비교
  if ($calc.Length -ne $header.Length) { return $false }
  $diff = 0
  for ($i = 0; $i -lt $calc.Length; $i++) { $diff = $diff -bor ([int][char]$calc[$i] -bxor [int][char]$header[$i]) }
  return ($diff -eq 0)
}

function Get-PendingFrom([string[]]$files) {
  $doneList = Get-Content $done -Encoding UTF8 -ErrorAction SilentlyContinue
  $results  = Get-ChildItem $root -Filter 'CLAUDE_RESULT_*.md' | ForEach-Object { $_.BaseName }
  foreach ($f in $files) {
    $leaf = Split-Path $f -Leaf
    if ($leaf -notmatch '^(지시서|CLAUDE_TASK)_.+\.md$') { continue }
    $m = [regex]::Match([IO.Path]::GetFileNameWithoutExtension($leaf), '(\d{8})_(.+)$')
    if (-not $m.Success) { continue }
    $date = $m.Groups[1].Value; $tag = $m.Groups[2].Value
    $has = $results | Where-Object { $_ -like "CLAUDE_RESULT_${date}_*" }
    if ($has -or ($doneList -contains $leaf)) { continue }
    return $leaf
  }
  return $null
}

$listener = [System.Net.HttpListener]::new()
$listener.Prefixes.Add("http://127.0.0.1:$Port/")
$listener.Start()
Write-Log "수신기 시작 http://127.0.0.1:$Port/gh  (커밋: $((git rev-parse --short HEAD)))"

while ($listener.IsListening) {
  $ctx = $listener.GetContext()          # 블로킹 — Ctrl+C 로 종료
  $req = $ctx.Request; $res = $ctx.Response
  try {
    if ($req.HttpMethod -ne 'POST' -or $req.Url.AbsolutePath -ne '/gh') {
      $res.StatusCode = 404; $res.Close(); continue
    }
    $ms = [IO.MemoryStream]::new(); $req.InputStream.CopyTo($ms); $body = $ms.ToArray()
    if ($body.Length -gt 2MB) { $res.StatusCode = 413; $res.Close(); continue }
    if (-not (Test-Signature $body (($req.Headers['X-Hub-Signature-256'])))) {
      Write-Log '서명 불일치 — 버림'; $res.StatusCode = 401; $res.Close(); continue
    }
    $event = $req.Headers['X-GitHub-Event']
    if ($event -ne 'push') { $res.StatusCode = 204; $res.Close(); continue }

    $j = [Text.Encoding]::UTF8.GetString($body) | ConvertFrom-Json
    if ($j.ref -ne 'refs/heads/main') { $res.StatusCode = 204; $res.Close(); continue }

    $changed = @()
    foreach ($c in $j.commits) { $changed += $c.added + $c.modified }
    $target = Get-PendingFrom $changed
    if (-not $target) { Write-Log "push 수신 — 새 지시서 없음 ($($changed.Count)개 파일)"; $res.StatusCode = 204; $res.Close(); continue }

    if (Test-Path $lock) {
      $age = (Get-Date) - (Get-Item $lock).LastWriteTime
      if ($age.TotalMinutes -lt 90) { Write-Log "실행 중 — 겹침 차단($target)"; $res.StatusCode = 409; $res.Close(); continue }
      Remove-Item $lock -Force   # 90분 넘은 락은 죽은 것으로 본다
    }
    New-Item -ItemType File $lock | Out-Null
    if ($DryRun) { Write-Log "시험 모드 — 실행할 지시서: $target (claude 띄우지 않음 · 락 유지)"; $res.StatusCode = 202; $res.Close(); continue }
    Add-Content $done $target -Encoding UTF8

    git pull --rebase origin main 2>&1 | Add-Content (Join-Path $logDir 'git.log') -Encoding UTF8
    $outLog = Join-Path $logDir ("run_" + (Get-Date -Format 'yyyyMMdd_HHmmss') + ".log")
    Start-Process -FilePath 'powershell' -ArgumentList @(
      '-NoProfile','-ExecutionPolicy','Bypass','-Command',
      "Set-Location -LiteralPath '$root'; claude -p '/전체실행 $target' --allowedTools 'Bash,Read,Write,Edit,Glob,Grep,Task,mcp__playwright__*' *> '$outLog'; Remove-Item -LiteralPath '$lock' -Force"
    ) -WindowStyle Minimized
    Write-Log "실행 시작: $target → $(Split-Path $outLog -Leaf)"
    $res.StatusCode = 202; $res.Close()
  } catch {
    Write-Log ("오류: " + $_.Exception.Message)
    try { $res.StatusCode = 500; $res.Close() } catch {}
  }
}
