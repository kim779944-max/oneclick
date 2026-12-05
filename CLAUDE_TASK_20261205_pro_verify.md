# CLAUDE_TASK_20261205_pro_verify — DESKTOP-02 PC 클로드 코드 (Pro)

> 발행: 2026-12-05 (지니) · 대상: `DESKTOP-02` PC 클로드 코드
> 저장소: `kim779944-max/oneclick` (= https://autooneclick.com)
> 대표님 지시: **“크레딧 없어도 안 끊기게 연결하여 프로 가자”** — 피클 크레딧이 0이어도 이 문서 하나로 PC가 빌드·푸시·실물 검수·상황판 게시까지 끝냅니다.

---

## 0. 먼저 확인 (5분) — 사규가 저장소에 심어졌는지

이 문서와 같은 커밋에 아래가 들어 있습니다. **있으면 읽고, 없으면 이 문서의 부록 A로 만든다.**

| 경로 | 역할 | 확인 |
|---|---|---|
| `CLAUDE.md` | 영구 사규집 (색·3종 틀·물건표 7칸·검수/상황판) | `head -40 CLAUDE.md` |
| `.claude/settings.json` | Stop 훅 등록 | `cat .claude/settings.json` |
| `.claude/hooks/stop-check.cjs` | 종료 전 상황판·Playwright 검수 자동 점검 | `echo '{}' \| node .claude/hooks/stop-check.cjs; echo $?` |
| `.claude/agents/builder.md` | 제작자 에이전트 | `cat .claude/agents/builder.md` |
| `.claude/agents/inspector.md` | 검수자 에이전트 | `cat .claude/agents/inspector.md` |
| `.claude/commands/검수.md` · `정리.md` · `배포.md` | 슬래시 명령 | `ls .claude/commands` |

```bash
git pull --rebase origin main
node .claude/hooks/stop-check.cjs < /dev/null   # 기대: exit 2 + 안내문 (상황판 미갱신이면)
```
- Windows PowerShell에서는 `< /dev/null` 대신 `'' | node .claude/hooks/stop-check.cjs` 로 시험합니다.
- 훅이 **한 번 막고 두 번째는 통과**하면 정상입니다(무한 루프 방지 설계).

> Playwright MCP가 연결돼 있지 않으면 먼저 연결하세요:
> `claude mcp add playwright npx @playwright/mcp@latest`

---

## 1. [418] 제미나이 저속 매크로 — 이미지·영상 자동 생성 파이프라인

### 1-1. 만들 파일
```
tools/gemini_macro/
  run_macro.py           # 본체 (Python + Playwright)
  queue/                 # 작업 대기: {이름}.json + {이름}.jpg
  done/                  # 완료된 작업
  failed/                # 실패(로그 포함)
  out/                   # 내려받은 원본
  log/                   # 실행 로그 (ops/로 요약 게시)
  config.json            # 간격·한도 감지 문구·모델
```

### 1-2. 작업 파일 형식 (`queue/001_pharaoh_work.json`)
```json
{
  "id": "001_pharaoh_work",
  "prompt": "이 사진 속 인물들이 자연스럽게 일하는 분위기로, 카메라가 천천히 다가가는 5초 영상",
  "image": "queue/001_pharaoh_work.jpg",
  "kind": "video",
  "out_name": "pharaoh_work",
  "target_dir": "corps-room/bg"
}
```

### 1-3. 동작 (한 사이클)
1. `queue/` 에서 가장 오래된 작업 1건을 집는다
2. 상시 로그인된 크롬(사용자 프로필)으로 제미나이를 연다 — **새 프로필로 로그인하지 않는다**
3. 기준 사진 첨부 → 프롬프트 입력 → 전송
4. **완료 대기(최대 180초)**: 생성 표시가 사라지고 결과 요소가 나타날 때까지 폴링
5. 결과 다운로드 → `out/` → `ffmpeg` 핑퐁 MP4 변환 → `target_dir`
6. 성공: `queue/` → `done/`, 실패: `failed/` + 스크린샷·HTML 저장
7. **다음 작업까지 5~10분 대기** (config의 `interval_sec`, 기본 420초)

### 1-4. 안전장치 (반드시 구현)
- **저속**: 기본 7분 간격, 하루 최대 40건 (`max_per_day`)
- **한도 감지**: 화면에 `한도`, `limit`, `잠시 후`, `try again later` 문구가 보이면 → **즉시 중단**, `log/limit_YYYYMMDD_HHMM.txt` 남기고 6시간 대기 후 재개
- **로그인 풀림·캡차**: 재시도 금지. `failed/` 로 옮기고 **사람 호출**(`ops/` 에 `state:"확인 필요"` 게시)
- **안전 필터 거절**: 같은 프롬프트 재시도 금지(2회까지). `failed/` 에 사유 기록
- **절대 금지**: 병렬 탭 여러 개로 동시 생성, 1분 이하 반복, 프록시·UA 위조

### 1-5. 실행
```powershell
# Windows PowerShell
python tools\gemini_macro\run_macro.py --once      # 1건만 (시험)
python tools\gemini_macro\run_macro.py --loop      # 상시
```
```bash
# Git Bash
python tools/gemini_macro/run_macro.py --once
python tools/gemini_macro/run_macro.py --loop
```

### 1-6. 결과 게시
- `log/summary_YYYYMMDD.json` → `ops/status.yml` 의 `pc_macro` 항목에 요약(성공/실패/남은 큐)
- 생성물은 **대표님 확인 전에는 라이브에 걸지 않는다.** `target_dir` 반영은 `/검수` 통과 후.

---

## 2. [420] PC 사용자 폴더 안전 정리 — 지우지 않고 분리

### 2-1. 대상
`%USERPROFILE%\Downloads`, `%USERPROFILE%\Documents`, `%USERPROFILE%\Pictures`
(바탕화면은 이전 회차에 완료)

### 2-2. 절대 원칙
1. **영구 삭제 금지** — `삭제후보_YYYYMMDD/` 로 **이동**만
2. **시스템 폴더 제외** — `Windows`, `Program Files*`, `ProgramData`, `AppData`, `$Recycle.Bin`, `System Volume Information`, `node_modules`, `.git`
3. **내용 해시(100% 동일)** 만 중복으로 인정 — 이름 같은 것은 중복 아님
4. 그룹마다 **가장 오래된 1개는 남긴다**
5. 이동 로그 `_이동목록.csv` 필수 (되돌리기 근거)

### 2-3. 순서
```powershell
# 1) 세어만 본다 (이동 없음)
/정리
# 2) 숫자를 대표님께 보고 → 승인 후
/정리 --apply
```

### 2-4. 보고 예
> 다운로드·문서·사진에서 완전히 같은 파일 **37쌍**, 회수 **2.4GB**.
> 지우지 않고 `삭제후보_20261205/` 로 옮겼습니다. `_이동목록.csv` 로 원상복구 가능합니다.

> ⚠️ 승인 없이 `--apply` 하지 않는다. 지니/대표님 승인 문자열이 있을 때만.

---

## 3. [420] 전 트랙 Playwright MCP 실물 검수

### 3-1. 검수 대상 (오늘 배포분)
| # | URL | 확인 포인트 |
|---|---|---|
| 1 | `/listing/poster.html` | 물건표 **7칸** + 문자 입력 + 미리보기/저장 |
| 2 | `/bizcard/` | 매물장 목록·상세·4버튼 |
| 3 | `/showcard/` | 도형 11종·크기 슬라이더 |
| 4 | `/corps-room/` | **7테마** 전환(파라오·한복·공장·빌리지·삼국지·재벌·로마) |
| 5 | `/ops/` | 얼굴 동그라미 없음 · **가슴 이름표**만 · 영상 재생 |
| 6 | `/theform/legal.html` | 상황 1칸 → 서류 생성 · 증빙 병합 · PDF/이미지/hwpx |
| 7 | `/therestore.html` | 사진 넣기 → 선명 복원 → 면책 바 → 저장 |
| 8 | `/memory/` | 숫자 장면 · 5대 기억법 탭 · 연속 재생 |
| 9 | `/sender/` | 200 · 문자 발송 화면 열림 |
| 10 | `/slope/` | 주소 입력 → 경사 결과 |

### 3-2. 각 URL마다
1. `browser_navigate`
2. `browser_console_messages` → **에러 0건**
3. 실제 입력·클릭 (물건표는 아래 실전 문자)
   ```
   *동두천시 동두천동산46-74,73
   204평 / 도시지역 자연녹지
   201 500/35
   203 6000만원 전세
   ```
4. **확대 미리보기 → 뒤로가기 → 저장(이미지/PDF/hwpx)** 실제로 눌러 보기
5. 390px 폭에서 가로 스크롤 0
6. 스크린샷 저장 `ops/shots/20261205/<n>_<상품>.png`

### 3-3. 통과 기준
- 콘솔 에러 **0**
- 7칸 전부 정상 (물건표)
- 미리보기·뒤로가기·저장 3종 동작
- 폰 390px 깨짐 없음

### 3-4. 결과 남기기
```json
// .claude/last-verify.json
{"date":"2026-12-05","url":"https://autooneclick.com/listing/poster.html","note":"7칸 통과 · 콘솔 0건 · 390px OK"}
```

---

## 4. 상황판 게시 + 푸시

### 4-1. `ops/status.json`
- `date`: `2026-12-05`
- 트랙별 `state`: `완료` / `결함` / `검수 대기` / `확인 필요`
- `url`: 라이브 주소
- `pc`: `{ "macro": {...}, "cleanup": {...}, "verify": {...} }`

### 4-2. `ops/brief/2026-12-05.md`
한 줄 요약 + 링크 (6줄 이내)

### 4-3. 푸시
```bash
git add -A
git commit -m "chore(418·420 PC): 제미나이 매크로·폴더 정리·전 트랙 실물 검수 결과 게시"
git push origin main
```

---

## 5. 보고 형식 (PC → 지니/대표님)

```
[사규] CLAUDE.md · Stop훅 · builder/inspector · /검수·/정리·/배포 확인 (O/X)
[매크로 418] 큐 N건 중 성공 A / 실패 B / 한도대기 C · 로그 <경로>
[정리 420] 중복 N쌍 · 회수 X GB · 이동 O · 삭제 0건 · 로그 <경로>
[검수] 통과 10 / 결함 0 / 미확인 0 (상품별 한 줄)
[상황판] ops/status.json · ops/brief/2026-12-05.md 갱신 · 커밋 <해시>
[막힌 것] 없음 / (있으면 무엇이·왜·무엇이 필요한지)
```

---

## 부록 A — 사규 파일이 없을 때 (재생성)

`CLAUDE.md`, `.claude/settings.json`, `.claude/hooks/stop-check.cjs`, `.claude/agents/{builder,inspector}.md`, `.claude/commands/{검수,정리,배포}.md` 는 **이 커밋에 포함**되어 있습니다. 없으면:
```bash
git fetch origin main
git checkout origin/main -- CLAUDE.md .claude
```
그래도 없으면 지니에게 한 줄: “사규 파일 누락 — 재발행 필요”.

## 부록 B — 하지 말 것
- ❌ `Remove-Item` / `del` 로 어떤 파일도 지우기
- ❌ 제미나이 매크로를 1분 간격·병렬로 돌리기
- ❌ 로그인 새로 만들기, 캡차 직접 풀기
- ❌ 검수 없이 `완료` 표기
- ❌ 비밀키를 커밋에 포함
