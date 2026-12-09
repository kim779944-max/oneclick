# kakao_to_intake.ps1 — 463 S2 · PC 카톡 수집(423) 결과를 /api/intake 로 넘긴다
# - 423 수집기 본체(C:\kts\kakao)는 손대지 않는다. 그 수집기가 realty/inbox 에 복사한 kakao_*.jsonl(또는 *.txt)만 읽는다.
# - 방 이름은 해시로만 보낸다(저장소·서버에 방 이름 금지). 전화·계좌·주민번호는 보내기 전에 가린다.
# - 표시 파일: <파일>.sent(끝남) · <파일>.fail(실패 횟수) · 3회 실패하면 <파일>.skip 으로 넘어간다(무한 재시도 금지).
# - 응답 item 을 realty/inbox/parsed/YYYYMMDD.jsonl 에 쌓는다(realty/inbox 는 .gitignore — 공개 저장소에 안 올라감).
# - 작업 스케줄러: 기존 KTS-KakaoUIA(매시 02분) 뒤 05분에 이 스크립트를 걸면 된다(등록은 대표님 확인 후).
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools\kakao_to_intake.ps1
param(
  [string]$Inbox = (Join-Path $PSScriptRoot '..\realty\inbox'),
  [string]$Api = 'https://oneclick-4ex.pages.dev/api/intake',
  [int]$MaxFail = 3
)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$parsed = Join-Path $Inbox 'parsed'
New-Item -ItemType Directory -Force -Path $parsed | Out-Null
$outFile = Join-Path $parsed ((Get-Date -Format 'yyyyMMdd') + '.jsonl')
$utf8 = New-Object System.Text.UTF8Encoding($false)

function Get-Hash([string]$s) {
  $sha = [Security.Cryptography.SHA256]::Create()
  $b = $sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($s))
  (($b | ForEach-Object { $_.ToString('x2') }) -join '').Substring(0, 12)
}
function Hide-Private([string]$t) {
  $t = [regex]::Replace($t, '\d{6}\s?-\s?[1-4]\d{6}', '******-*******')                       # 주민번호
  $t = [regex]::Replace($t, '(01[016789])[-\s.]?(\d{3,4})[-\s.]?(\d{4})', '$1-****-$3')        # 휴대폰
  $t = [regex]::Replace($t, '\b\d{2,6}-\d{2,6}-\d{2,8}(-\d{1,4})?\b', { param($m) if ($m.Value -match '^\d{2,3}-\d{3,4}-\d{4}$') { $m.Value } else { '***-계좌-***' } })  # 계좌(전화 모양은 둠)
  $t
}
# OCR 줄들을 글 묶음으로 — 시각 줄(오전/오후 12:34)·날짜 줄에서 끊는다
function Split-Blocks($lines) {
  $blocks = @(); $cur = @()
  foreach ($l in $lines) {
    $s = ($l + '').Trim()
    if ($s -eq '') { continue }
    if ($s -match '^(오전|오후)\s?\d{1,2}[:;.]?\d{0,2}$' -or $s -match '^\d{4}년\s?\d{1,2}월\s?\d{1,2}일' -or $s -match '여기까지 읽으셨습니다') {
      if ($cur.Count) { $blocks += ,($cur -join "`n"); $cur = @() }
      continue
    }
    $cur += $s
  }
  if ($cur.Count) { $blocks += ,($cur -join "`n") }
  $blocks
}
function Send-Block([string]$text, [string]$roomHash, [string]$at) {
  $body = @{ src = 'kakao'; at = $at; from = 'room:' + $roomHash; text = $text } | ConvertTo-Json -Compress
  $wc = New-Object System.Net.WebClient
  $wc.Headers.Add('Content-Type', 'application/json; charset=utf-8')
  $wc.Headers.Add('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 KTS-intake')
  try { $res = $wc.UploadData($Api, 'POST', $utf8.GetBytes($body)) } finally { $wc.Dispose() }
  $utf8.GetString($res) | ConvertFrom-Json   # 응답은 UTF-8 로 직접 읽는다(PS 5.1 글자 깨짐 방지)
}

$files = Get-ChildItem $Inbox -File | Where-Object { $_.Extension -in '.jsonl', '.txt' }
$ok = 0; $bad = 0; $skipped = 0; $items = 0
foreach ($f in $files) {
  $sent = $f.FullName + '.sent'; $fail = $f.FullName + '.fail'; $skip = $f.FullName + '.skip'
  if ((Test-Path $sent) -or (Test-Path $skip)) { continue }
  try {
    $room = ''; $at = ''; $lines = @()
    if ($f.Extension -eq '.jsonl') {
      foreach ($raw in [IO.File]::ReadAllLines($f.FullName, $utf8)) {
        if (-not $raw.Trim()) { continue }
        $o = $raw | ConvertFrom-Json
        if (-not $room) { $room = [string]$o.room; $at = [string]$o.ts }
        $lines += [string]$o.text
      }
    } else {
      $lines = [IO.File]::ReadAllLines($f.FullName, $utf8)
      $room = ($f.BaseName -replace '^kakao_', '' -replace '_\d{8}_\d{4}$', '')
      $at = $f.LastWriteTime.ToString('s')
    }
    $rh = Get-Hash $room
    foreach ($blk in (Split-Blocks $lines)) {
      if ($blk.Length -lt 8) { continue }
      $r = Send-Block (Hide-Private $blk) $rh $at
      if ($r.item) {
        $r.item | Add-Member -NotePropertyName room -NotePropertyValue $rh -Force
        $r.item | Add-Member -NotePropertyName verdict -NotePropertyValue $r.verdict.kind -Force
        [IO.File]::AppendAllText($outFile, (($r.item | ConvertTo-Json -Compress -Depth 5) + "`n"), $utf8)
        $items++
      }
    }
    Set-Content -Path $sent -Value (Get-Date -Format 's') -Encoding ascii
    if (Test-Path $fail) { Remove-Item $fail }   # 표시 파일(스크립트가 만든 것)만 정리
    $ok++
  } catch {
    $n = 1; if (Test-Path $fail) { $n = [int](Get-Content $fail -TotalCount 1) + 1 }
    Set-Content -Path $fail -Value $n -Encoding ascii
    if ($n -ge $MaxFail) { Set-Content -Path $skip -Value ("실패 $n 회: " + $_.Exception.Message) -Encoding utf8; $skipped++ }
    $bad++
    Write-Host ("실패 {0} ({1}회): {2}" -f $f.Name, $n, $_.Exception.Message)
  }
}
Write-Host ("끝: 성공 {0} · 실패 {1} · 넘김(3회) {2} · 매물/후보 {3}건 → {4}" -f $ok, $bad, $skipped, $items, $outFile)
