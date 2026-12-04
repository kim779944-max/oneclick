# KTS 상황판 릴레이 (404) — 지니가 없을 때만 움직이는 대리 답변 + 완료 게시
#   1) inbox/ 에 지시가 있고 outbox/ 에 같은 이름의 회신이 없으면 → outbox/ 에 대리 회신을 남긴다.
#      · 지니가 깨어 있으면(같은 이름의 .jini 파일이 10분 안에 갱신됨) 아무것도 하지 않는다 — 지니 우선.
#   2) 작업이 끝나 결과 파일(CLAUDE_RESULT_*)이 생기면 → ops/status.json 의 해당 트랙을 '완료'로 바꾸고
#      ops/brief/{yyyy-MM-dd}.md 에 한 줄을 덧붙인다(같은 커밋으로 푸시되도록 저장만 한다).
#
# 사용법(PC):
#   powershell -NoProfile -ExecutionPolicy Bypass -File kts_relay.ps1 -OpsRepo "C:\path\to\oneclick" -Task CLAUDE_TASK_x.md -Result CLAUDE_RESULT_x.md
#   · OpsRepo 를 생략하면 이 스크립트가 있는 폴더에서 ops/ inbox/ outbox/ 를 찾는다.
param(
  [string]$Repo = $PSScriptRoot,
  [string]$OpsRepo = "",
  [string]$Task = "",
  [string]$Result = ""
)
$ErrorActionPreference = 'Continue'
if (-not $OpsRepo) { $OpsRepo = $Repo }
$Inbox  = Join-Path $OpsRepo 'inbox'
$Outbox = Join-Path $OpsRepo 'outbox'
$OpsDir = Join-Path $OpsRepo 'ops'
$Brief  = Join-Path $OpsDir  'brief'
$StateDir = Join-Path $env:LOCALAPPDATA 'KTS_autowatch'
$Log = Join-Path $StateDir 'relay.log'
New-Item -ItemType Directory -Force $StateDir | Out-Null
function Write-Log([string]$m) {
  Add-Content -Path $Log -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '  ' + $m) -Encoding UTF8
}

# ---------- 1) inbox → outbox 대리 회신 ----------
if ((Test-Path $Inbox) -and (Test-Path $Outbox)) {
  foreach ($f in (Get-ChildItem -LiteralPath $Inbox -Filter '*.md' -File)) {
    $outFile = Join-Path $Outbox $f.Name
    if (Test-Path -LiteralPath $outFile) { continue }
    # 지니 우선: 같은 이름의 .jini 표시가 10분 이내면 지니가 처리 중이므로 건너뛴다
    $jini = Join-Path $Inbox ($f.Name + '.jini')
    if ((Test-Path $jini) -and ((Get-Item $jini).LastWriteTime -gt (Get-Date).AddMinutes(-10))) { continue }
    $raw = Get-Content -LiteralPath $f.FullName -Raw -Encoding UTF8
    $lines = ($raw -split "`r?`n") | Where-Object { $_.Trim() } | Select-Object -First 3
    $body = @()
    $body += "# 대리 회신 — " + $f.Name
    $body += ""
    $body += "지니가 지금 깨어 있지 않아(크레딧 0·부재) PC 클로드 코드가 대신 접수했습니다."
    $body += "지시 원문 요약: " + (($lines -join ' / ').Trim())
    $body += ""
    $body += "- 지니가 다음 회차에 원문 그대로 다시 읽고 정식 답변을 올립니다."
    $body += "- 급한 확인(라이브 URL·에러)은 이 스레드에 한 줄 더 남겨 주세요."
    $body += ""
    $body += "작성: kts_relay.ps1 " + (Get-Date -Format 'yyyy-MM-dd HH:mm')
    Set-Content -LiteralPath $outFile -Value ($body -join "`r`n") -Encoding UTF8
    Write-Log ("대리 회신 작성: " + $f.Name)
  }
}

# ---------- 2) 완료 게시: ops/status.json + ops/brief ----------
if ($Task -and $Result) {
  $resPath = Join-Path $Repo $Result
  if ((Test-Path $resPath) -and (Test-Path $OpsDir)) {
    $today = Get-Date -Format 'yyyy-MM-dd'
    $briefFile = Join-Path $Brief ($today + '.md')
    New-Item -ItemType Directory -Force $Brief | Out-Null
    $oneLine = ((Get-Content -LiteralPath $resPath -Encoding UTF8) | Where-Object { $_.Trim() } | Select-Object -First 1)
    $line = "- " + (Get-Date -Format 'HH:mm') + " · " + $Task + " 완료 — " + $oneLine
    Add-Content -LiteralPath $briefFile -Value $line -Encoding UTF8
    # status.json — 같은 이름의 트랙이 있으면 완료로, 없으면 새 칸 추가
    $stPath = Join-Path $OpsDir 'status.json'
    if (Test-Path $stPath) {
      try {
        $st = Get-Content -LiteralPath $stPath -Raw -Encoding UTF8 | ConvertFrom-Json
        $hit = $null
        foreach ($t in $st.tracks) { if ($t.src -and ($Task -like ('*' + $t.src + '*'))) { $hit = $t } }
        if ($hit) { $hit.state = '완료'; $hit.src = $Task }
        else {
          if (-not $st.tracks) { $st | Add-Member -NotePropertyName tracks -NotePropertyValue @() }
          $st.tracks += [pscustomobject]@{ id = 't' + (($st.tracks | Measure-Object).Count + 1); name = '트랙'; task = $oneLine; state = '완료'; src = $Task }
        }
        $st.updated = (Get-Date -Format 'yyyy-MM-ddTHH:mm:sszzz')
        $st.updatedBy = 'kts_relay.ps1 (자동 게시)'
        ($st | ConvertTo-Json -Depth 8) | Set-Content -LiteralPath $stPath -Encoding UTF8
        Write-Log ('status.json 게시: ' + $Task)
      } catch { Write-Log ('status.json 갱신 실패: ' + $_.Exception.Message) }
    }
  }
}
