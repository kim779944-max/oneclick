# CLAUDE_TASK_20261206 — 카카오톡 매물방 읽기 전용 수집기 (적립메모 423)

> 대상 PC: 사무실 `DESKTOP-02` (Windows 10/11) · 카카오톡 PC 설치본
> 만드는 것: ① 방 목록·메시지 **읽기만** 하는 파이썬 수집기 ② 그 수집기를 감싸는 MCP 도구 ③ `realty/` 파이프라인 연결
> 이 문서는 PC 클로드 코드가 그대로 따라 실행하는 지시서다. **읽고 추측하지 말고, 아래 순서대로 만들고, 로그를 남긴다.**

---

## 0. 절대 금지 (하나라도 하면 이 작업은 실패다)

| 금지 | 이유 |
|---|---|
| 카카오톡 DB(`KakaoTalk.db`, `chatLogs`) **복호화·직접 열기** | 비공식 복호화는 약관 위반이고, 계정 정지·법적 문제를 대표님께 떠넘긴다 |
| LOCO 프로토콜·비공식 API로 서버 접속 | 계정 정지 위험. 우리는 **화면에 보이는 글자**만 읽는다 |
| 메시지 **전송·답장·자동응답·읽음 처리 조작** | 대표님 이름으로 나가는 말은 대표님만 한다 |
| 로그인 자동화·인증서/비밀번호 저장 | 계정 탈취로 보일 수 있는 행동 |
| 방 나가기·숨김·신고·차단 등 상태 변경 | 읽기 전용 원칙 위반 |
| 화면 캡처를 외부로 전송(클라우드 업로드) | 매물·개인정보 유출 |

> 허용되는 것: `pywinauto` 의 **UIA(Windows UI Automation)** 로 화면에 이미 그려진 텍스트를 **읽는** 것.
> 즉 "카카오톡 창이 열려 있고, 그 안의 글자를 읽는다"까지다. 프로그램은 아무것도 누르지 않는다.

---

## 1. 사전 조건 (대표님이 직접 하시는 부분 — 자동화하지 않는다)

1. `DESKTOP-02` 에서 카카오톡 PC 로그인 (대표님 직접).
2. 감시할 방을 **즐겨찾기(★)** 에 고정하고 이름을 정한다. 예:
   - `교환매물-수도권`
   - `교환매물-지방`
   - `매물문의`
3. 방 이름 목록을 `realty/config/kakao_rooms.json` 에 적는다(아래 4장).
4. PC 화면 잠금이 걸리면 UIA 읽기가 실패한다 → 전원·절전 설정에서 "화면 끄지 않음"으로 두거나, 잠금 상태에서는 수집기가 **조용히 건너뛰고 로그만 남긴다**(오류로 죽지 않는다).

---

## 2. 폴더 구조 (저장소 밖, PC 로컬)

```
C:\kts\kakao\
  kakao_uia_discover.py     # 1회용: 창·컨트롤 구조를 덤프 (설계 확인)
  kakao_uia_reader.py       # 본 수집기 (읽기 전용)
  config\rooms.json         # 방 이름 목록
  logs\reader_YYYYMMDD.log
  out\kakao_{방}_{YYYYMMDD_HHMM}.jsonl
```

`realty/` 쪽은 저장소 안에서 이렇게 받는다(수집기가 직접 쓰지 않고, 동기화 스크립트가 복사):

```
realty/inbox/kakao_{방}_{YYYYMMDD_HHMM}.jsonl
realty/config/kakao_rooms.json
```

---

## 3. 1단계 — 구조 확인 (discover)

카카오톡 PC 버전마다 컨트롤 이름이 다르다. **먼저 덤프해서 실제 이름을 확인**하고, 그 이름을 reader 의 상수로 넣는다.

```python
# kakao_uia_discover.py  — 실행 전에 카톡 채팅창 하나를 열어 둔다
import json, sys
from pywinauto import Desktop

def dump(ctrl, depth=0, max_depth=6, out=None):
    if depth > max_depth:
        return
    try:
        info = ctrl.element_info
        out.append({
            "depth": depth,
            "name": info.name,
            "control_type": info.control_type,
            "class_name": info.class_name,
            "automation_id": info.automation_id,
            "rect": list(info.rectangle) if info.rectangle else None,
        })
    except Exception as e:
        return
    try:
        for child in ctrl.children():
            dump(child, depth + 1, max_depth, out)
    except Exception:
        pass

if __name__ == "__main__":
    out = []
    for w in Desktop(backend="uia").windows():
        t = (w.window_text() or "")
        if "카카오톡" in t or "KakaoTalk" in t:
            out.append({"window": t, "class": w.element_info.class_name})
            dump(w, 0, 7, out)
    json.dump(out, open("logs/uia_tree.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("controls:", len(out))
```

- 결과 `logs/uia_tree.json` 에서 **메시지 목록 컨트롤**(보통 `List`/`Pane` 이고 이름에 방 제목이 들어 있음)과 **각 메시지 항목**(`ListItem`/`Text`)을 찾는다.
- 찾은 `class_name` + `automation_id` 를 4장 상수에 넣는다.
- **덤프 파일은 개인정보가 들어 있으니 저장소에 올리지 않는다**(`.gitignore` 확인).

---

## 4. 2단계 — 본 수집기 (읽기 전용)

```python
# kakao_uia_reader.py  — 화면에 보이는 글자만 읽는다. 아무것도 누르지 않는다.
"""
사용법:
  python kakao_uia_reader.py --room "교환매물-수도권" --limit 200
  python kakao_uia_reader.py --all --mask
"""
import argparse, hashlib, json, os, re, sys, time
from datetime import datetime
from pywinauto import Desktop

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, "out")
LOG = os.path.join(ROOT, "logs")
ROOMS = os.path.join(ROOT, "config", "rooms.json")

# ↓↓↓ discover 결과로 채운다 (버전마다 다름) ↓↓↓
MAIN_WINDOW_HINT = "카카오톡"          # 메인 창 제목에 들어가는 말
CHAT_LIST_CLASS  = "EVA_VH_ListControl_DblClick"   # 채팅방 목록
MSG_LIST_CLASS   = "EVA_VH_ListControl_DblClick"   # 대화 내용 목록 (실제 값으로 교체)
# ↑↑↑ 여기까지 ↑↑↑

PHONE = re.compile(r"01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}")
ACCT  = re.compile(r"\d{2,6}[-\s]\d{2,6}[-\s]\d{2,8}")
RRN   = re.compile(r"\d{6}[-\s]?[1-4]\d{6}")

def log(msg):
    os.makedirs(LOG, exist_ok=True)
    line = f"{datetime.now():%Y-%m-%d %H:%M:%S} {msg}"
    print(line)
    with open(os.path.join(LOG, f"reader_{datetime.now():%Y%m%d}.log"), "a", encoding="utf-8") as f:
        f.write(line + "\n")

def mask(text):
    text = RRN.sub("******-*******", text)
    text = ACCT.sub("***-**-******", text)
    text = PHONE.sub("010-****-****", text)
    return text

def find_chat_window(room):
    """방 제목이 창 제목에 들어 있는 채팅창을 찾는다. 없으면 None(열지 않는다)."""
    for w in Desktop(backend="uia").windows():
        try:
            t = w.window_text() or ""
        except Exception:
            continue
        if room in t:
            return w
    return None

def read_messages(win, limit):
    """UIA 로 보이는 메시지를 위에서 아래로 읽는다. 클릭·키 입력 없음."""
    rows = []
    try:
        texts = win.descendants(control_type="Text")
    except Exception as e:
        log(f"descendants 실패: {e}")
        return rows
    for t in texts[-limit:]:
        try:
            s = (t.window_text() or "").strip()
        except Exception:
            continue
        if not s:
            continue
        rows.append({"text": s})
    return rows

def dedupe(rows, room):
    seen_path = os.path.join(LOG, f"seen_{room}.txt")
    seen = set()
    if os.path.exists(seen_path):
        seen = set(open(seen_path, encoding="utf-8").read().split("\n"))
    out = []
    for r in rows:
        h = hashlib.sha1((room + "|" + r["text"]).encode("utf-8")).hexdigest()[:16]
        if h in seen:
            continue
        seen.add(h)
        r["hash"] = h
        out.append(r)
        with open(seen_path, "a", encoding="utf-8") as f:
            f.write(h + "\n")
    return out

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--room")
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--limit", type=int, default=200)
    ap.add_argument("--mask", action="store_true")
    a = ap.parse_args()

    rooms = []
    if a.all:
        cfg = json.load(open(ROOMS, encoding="utf-8"))
        rooms = cfg.get("rooms", [])
    elif a.room:
        rooms = [a.room]
    else:
        print("--room 또는 --all 필요"); sys.exit(2)

    os.makedirs(OUT, exist_ok=True)
    total = 0
    for room in rooms:
        win = find_chat_window(room)
        if not win:
            log(f"[건너뜀] '{room}' 창이 열려 있지 않음 (대표님이 방을 열어 두면 읽습니다)")
            continue
        rows = read_messages(win, a.limit)
        rows = dedupe(rows, room)
        if not rows:
            log(f"[빈 결과] '{room}' — 새 글 없음")
            continue
        ts = datetime.now().strftime("%Y%m%d_%H%M")
        safe = re.sub(r"[^\w가-힣-]", "_", room)
        path = os.path.join(OUT, f"kakao_{safe}_{ts}.jsonl")
        with open(path, "w", encoding="utf-8") as f:
            for r in rows:
                txt = mask(r["text"]) if a.mask else r["text"]
                f.write(json.dumps({"room": room, "ts": datetime.now().isoformat(timespec="seconds"),
                                    "text": txt, "hash": r["hash"]}, ensure_ascii=False) + "\n")
        total += len(rows)
        log(f"[수집] '{room}' {len(rows)}줄 → {os.path.basename(path)}")
    log(f"[끝] 총 {total}줄")
    return 0

if __name__ == "__main__":
    sys.exit(main())
```

**읽기 전용 보장 3중 장치**
1. 코드에 `send_keys`, `click_input`, `type_keys`, `set_edit_text`, `press` 가 **한 번도 나오지 않는다** — 정적 검사로 확인:
   ```bash
   grep -nE "send_keys|click_input|type_keys|set_edit_text|\.press\(|double_click" kakao_uia_reader.py && echo "금지 함수 발견: 실패" || echo "읽기 전용 확인"
   ```
2. 창을 **찾기만** 한다(`find_chat_window`). 없으면 열지 않고 건너뛴다.
3. 결과 파일은 `out\` 에만 쓰고, 카톡 쪽에는 아무 상태도 바꾸지 않는다.

---

## 5. 3단계 — `realty/` 파이프라인 연결

동기화 스크립트(작업 스케줄러에서 수집기 다음에 실행):

```powershell
# C:\kts\kakao\sync_to_realty.ps1
$src = "C:\kts\kakao\out"
$dst = "C:\kts\oneclick\realty\inbox"
New-Item -ItemType Directory -Force -Path $dst | Out-Null
Get-ChildItem $src -Filter "kakao_*.jsonl" | ForEach-Object {
  $target = Join-Path $dst $_.Name
  if (-not (Test-Path $target)) { Copy-Item $_.FullName $target }
}
```

`realty/` 쪽 처리 규칙(파이프라인 담당이 구현):
- 입력: `realty/inbox/kakao_*.jsonl` (1줄 = 1메시지, `hash` 로 중복 제거)
- 매물 후보 판별: 주소 패턴(`…동 산12-3`, `…리 123-4`), 면적(`평`, `㎡`), 금액(`억`, `만`, `500/35`), 연락처
- 후보면 `realty/candidates/{YYYYMMDD}.json` 에 적재, 아니면 `realty/pass/` 로
- **읽은 글을 그대로 답장하지 않는다.** 발송은 대표님 승인 뒤 별도 도구로만.

---

## 6. 4단계 — MCP 도구 설계 (지니가 쓸 창구)

`kakao-reader-mcp` (로컬 stdio 서버, PC 에서만 실행):

| 도구 | 입력 | 출력 | 비고 |
|---|---|---|---|
| `kakao_list_rooms` | 없음 | `[{room, open, unread}]` | 방 이름만. 내용 없음 |
| `kakao_read_room` | `{room, limit=100, mask=true}` | `[{ts, text, hash}]` | **읽기 전용**, 새 글만 |
| `kakao_status` | 없음 | `{last_run, collected, skipped}` | 수집기 로그 요약 |

- MCP 서버도 내부적으로 위 `kakao_uia_reader.py` 를 **subprocess 로 실행만** 한다(직접 UIA 조작 코드를 중복 구현하지 않는다).
- 도구 설명에 "읽기 전용"을 명시하고, 쓰기 도구는 **아예 만들지 않는다**.

---

## 7. 5단계 — 검증 (이걸 통과해야 완료)

| # | 확인 | 통과 기준 |
|---|---|---|
| 1 | `grep` 금지 함수 검사 | "읽기 전용 확인" 출력 |
| 2 | 방 1곳 수동 실행 | 로그에 `[수집] '…' N줄` (N≥1) |
| 3 | 같은 방 2번째 실행 | 새 글 0줄(중복 제거 동작) 또는 새 글만 |
| 4 | 방을 닫고 실행 | `[건너뜀]` 로그, **오류로 죽지 않음** |
| 5 | 카톡 화면 확인 | 보낸 메시지·읽음 표시에 변화 **0건** |
| 6 | `realty/inbox` | jsonl 파일 생성, 1줄 1메시지, `hash` 있음 |
| 7 | 개인정보 | `--mask` 실행 시 주민번호·계좌·전화 마스킹 확인 |
| 8 | 30분 연속 | CPU 5% 이하, 로그 크기 정상 |

검증 결과는 `C:\kts\kakao\logs\verify_20261206.md` 에 표로 남기고, 저장소에는 **요약만** 커밋한다(대화 원문 금지).

---

## 8. 6단계 — 스케줄

```powershell
schtasks /Create /TN "KTS-KakaoUIA" /SC HOURLY /MO 1 /ST 00:02 ^
  /TR "C:\Python311\python.exe C:\kts\kakao\kakao_uia_reader.py --all --mask" /F
```
- 매시 02분 1회(부하 최소), 실행 시간 제한 5분.
- 3회 연속 실패하면 `logs\ALERT.txt` 에 남기고 지니가 다음 02:00 회차에서 읽는다.

---

## 9. 대표님 승인 필요 (실행 전에 물어본다)

1. 감시할 **방 이름 3~5개** 확정 (위 4장 `rooms.json`).
2. `--mask` 기본값: **켜기** 권장(전화·계좌·주민번호 마스킹). 매물 연락처가 필요하면 별도 승인.
3. 보관 기간: 원문 jsonl **30일** 후 삭제 권장.

---

## 10. 완료 보고 형식

```
[통과] 8개 검증 — 로그 경로 / 수집 줄 수 / 읽기 전용 grep 결과
[결함] (있으면) 증상 → 재현 → 화면 위치
[미확인] (있으면) 예: 화면 잠금 상태에서만 실패
```
