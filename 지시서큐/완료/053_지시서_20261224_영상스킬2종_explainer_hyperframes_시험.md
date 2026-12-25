# 지시서 053 — 영상 스킬 2종 시험 — `explainer-video`(척척파라오 20~30초 브리핑) · `hyperframes`(더통역 20초 홍보 숏츠) — 2026-12-24

> **필수 규칙 (모든 코드·지시서 공통)**
> ※ 라이브러리·API 사용 부분은 context7로 최신 문서 확인 후 작성할 것
> ※ 영구 검수 헌법(565): 손님이 돈 주고 사서 사용할 때 돈이 안 아까워야 하고, 산 목적을 바로 해결할 수 있어야 해
> ※ 전 앱 UI 원칙(609): 화면 고정 · 버튼 최소화 · 반투명 스위치 · 상황 연동 노출(최대 노출 금지)

> **출처**: 대표님 선택 2026-12-24 08:14:57 KST — 질문카드 `어느 것부터 PC 코드에 시험 지시서로 올려 볼까요?` → **`d) 둘 다 시험 (explainer-video + hyperframes)`** (`ask:character_prod_user_user-live-47f28d44-7879-4751-956c-dea3e15fe20f:cht_01majjy3r72rfzgvgjt6m8cw59:1`). 지니 제안(2026-12-24 08:12~08:14 KST) — `explainer-video`(★5,795 · MIT · 영상비 $0) · `hyperframes`(★112.5k · Apache-2.0 · HeyGen).
> **실측: 2026-12-24 08:18~08:22 KST · main HEAD `fdb03be`** (`ops: 12/24 새벽 5시 군단 회의실 안건 A-20261224-001(no 17) 게시`) · `지시서큐/완료` 052까지 · `지시서큐/대기` 0건 → 이 지시서가 **053**

| # | 확인한 것 | 실측값 (2026-12-24 08:18 KST · GitHub API·raw·npm registry) |
|---|---|---|
| 1 | A 저장소 | `doorlessai/explainer-video` · **MIT** · ★5,795 · main `54a75ec` (2026-12-20 11:40 UTC, `feat: integrate the 132-example thumbnail gallery…`) · 저장소 크기 299,385KB(~300MB) · `package.json` **v4.0.0** · npm `explainer-video`는 0.4.1(구판) → **npm 설치 금지, GitHub 클론으로** |
| 2 | A 구성 | `styles/` **132종**(각 `style.json`·`STYLE.md`·`demo/index.html`) · `core/`(`cli.mjs`·`build-film.mjs`·`render/{browser,render-video,readcheck}.mjs`·`audio/{tts_align.py,mix_master.py,openspeaker-tts.mjs}`·`runtime/*.js`) · `skills/explainer-video/SKILL.md` 14,283B + `references/` 7개 · `docs/i18n/README.ko.md`(한국어 README 있음) · `AGENTS.md` · `.claude-plugin/` |
| 3 | A 필요 도구 | Node+npm(`package.json`에 `engines` 없음 · npm 배포판은 `>=22`) · `npm install` 의존성 `playwright-core ^1.50.0` · `three ^0.170.0` · **시스템 Chrome/Chromium**(`core/render/browser.mjs`가 `CHROME_PATH`와 Windows `…\Google\Chrome\Application\chrome.exe` 경로를 찾는다) · **FFmpeg** · **Python3 + `edge-tts`**(음성) |
| 4 | A 음성·한국어 | `core/audio/tts_align.py` `DEFAULT_VOICES` = `en`·`en-female`·`zh`·`zh-female` **한국어 프리셋 없음** → `--voice`로 직접 지정(edge-tts 한국어 보이스 `ko-KR-SunHiNeural` 여 · `ko-KR-InJoonNeural` 남 — `edge-tts --list-voices`로 실측 확인할 것) · 오프라인 폴백은 macOS `say`만 쓰고 그 밖에는 **무음**(난이도 pacing만) · 템플릿 글꼴은 시스템 글꼴(`Arial`·`Georgia`·`"Arial Black"` 등) → 한글은 Chrome 폴백 글꼴에 맡김(한글 전용 글꼴 지정 없음) |
| 5 | A 렌더 | `node core/build-film.mjs <style\|html> --out x.mp4 --aspect 9:16 --fps 30 [--no-voice] [--poster p.webp]` = readcheck(겹침 QA) → TTS → `mix_master.py`(-14 LUFS) → `render-video.mjs`(headless Chrome 프레임 → FFmpeg H.264) · 단독 QA `node core/render/readcheck.mjs <html> --aspect both` · `node core/cli.mjs list`(132종 목록) |
| 6 | A 광고·업셀 | `skills/explainer-video/SKILL.md`가 **OpenSpeaker**(유료 TTS, 추천 링크 `?r=…`) · **Renoise AI**(추천 링크 `?utm_…`)를 대화 중 1회 권하라고 지시 → **우리 산출물·보고서에 그 링크·추천 문구 금지** |
| 7 | B 저장소 | `heygen-com/hyperframes` · **Apache-2.0** · ★112,862 · main `8fd5917` (2026-12-23 22:02 UTC) · npm `hyperframes` **0.10.66** · `engines.node >=22.19.0` · unpacked 28.6MB · npm 최신 태그 `v0.10.66` · 저장소 ~600MB(Git LFS 회귀 기준 `.mp4` 약 240MB → 클론이 필요하면 `--depth 1` + `GIT_LFS_SKIP_SMUDGE=1`) |
| 8 | B 필요 도구 | **Node ≥22.19** · **FFmpeg + FFprobe** · Chrome(번들 `chrome-headless-shell` — 없으면 `npx hyperframes browser ensure`, 또는 `render` 첫 실행이 내려받음) · `npx hyperframes doctor --json`으로 확인 · `npx skills`(vercel-labs/skills)는 **Node ≥22.20** 필요 |
| 9 | B 명령 | `init <dir> --skip-skills --resolution portrait --non-interactive [--example product-promo]`(예시: `blank`·`product-promo`·`kinetic-type`·`swiss-grid`·`vignelli`·`warm-grain`·`nyt-graph`…) · `check --json` · `lint` · `preview --background --no-open`(기본 포트 3002, `--stop`으로 종료) · `render -o out.mp4 [--quality looks\|delivery\|draft] [--fps 30] [--workers N]` · 기본 1920×1080 30fps, 세로는 `--resolution portrait` 또는 root `data-width="1080" data-height="1920"` |
| 10 | B 계약 | root `data-duration`·`data-width`·`data-height` · 등장 요소마다 `class="clip"` + `data-start`·`data-duration` · `window.__timelines["<id>"] = tl` · `Date.now()`·`Math.random()`·network fetch·타이머·`repeat:-1` 금지 · `.clip`에 `display/visibility` 트윈 금지 · 세로는 `check`의 `outside_safe_zone` 경고(1080×1920에서 가로 120~888px·세로 288~1248px, 840px 아래는 780px) 안에 글자 |
| 11 | B 글꼴 | 번들 글꼴 18종(Inter·Montserrat·Outfit·Nunito·Oswald·League Gothic·Archivo Black·Space Mono·IBM Plex Mono·JetBrains Mono·EB Garamond·Playfair Display·Source Code Pro·Noto Sans JP·Roboto·Open Sans·Lato·Poppins)은 **라틴만** 번들 · 번들 글꼴의 다른 굵기는 Google Fonts에서 받아 `~/.cache/hyperframes/fonts`에 캐시 · 그 밖의 글꼴은 `@font-face` 필요(lint 오류 `font_family_without_font_face`) · `local()`만 쓰면 lint 경고 `font_face_local_only`(이 PC에만 있는 글꼴) → **한글 woff2(예: Noto Sans KR, OFL)를 `assets/fonts/`에 넣고 `@font-face`** |
| 12 | B 유료·외부전송 | 유료: HyperFrames Studio Pro **$25/월**(README 기준)·`cloud render`·AWS Lambda·`share`·`publish`·`auth login`(HeyGen 계정)·`/media-use`의 HeyGen 아바타·음성 · **이번 시험은 로컬 렌더만** · SKILL.md가 시키는 `npx hyperframes events --skill=hyperframes`(사용 기록 전송)·`--skill=` 기록·`usage` 조회, `npx skills` 텔레메트리(`DISABLE_TELEMETRY=1`로 끔) → **모두 끈다** |
| 13 | B 스킬 설치 | `npx skills add heygen-com/hyperframes --skill <이름>` · 비대화형에서 `--skill` 없이 돌리면 **10종 전부** 깔림 → core 4개(`hyperframes`·`hyperframes-cli`·`hyperframes-registry`·`media-use`)만 · 기본이 **현재 프로젝트 설치**(`.agents/skills/<name>`, `-g`만 전역) |
| 14 | 이번 회차 | 코드 수정 0 — 050(간단 매물장)·051(더통역)·052(진입 지도) 결과 위에 아무것도 얹지 않는다(되돌리지도 않는다). 라이브 사이트 무관 |
| 15 | `더통역` 문구 근거 | 051 실측 — 확정가 **9,900원(1회 결제)** · **첫날 하루 전체 기능 체험** · **스위치 하나** · 회피명 **`더통역 — 내 이어폰·상대 스피커 통역`** · `602` 금지어 `좌우 분리`·`동시통역` · 화면에는 `9,900원`만(부가세 별도는 결제 안내에만) |

### 대표님 지시 (원문·취지)

- 질문카드 선택 `"둘 다 시험 (explainer-video + hyperframes)"` → 두 스킬을 **PC `코드`가 로컬에서 시험**하고 실측 비교.
- `explainer-video` — `척척파라오` 부동산 브리핑을 AI 생성비 $0로 뽑을 수 있는지.
- `hyperframes` — `더통역` 20초 홍보 숏츠를 양산할 수 있는지. `602` 금지어는 시험 문구에서도 쓰지 않는다.
- 승인 범위는 **이 지시서 1건을 `지시서큐/`에 올리는 것까지**(지니가 2026-12-24 08:20 KST 푸시). 실행은 PC `코드`가 큐 규칙대로 집어서 한다. 라이브 사이트·기존 앱 코드·배포·외부 발송·결제는 이 지시서로 승인되지 않는다.

---

## 0. 한 줄 정의

**로컬 격리 폴더(`C:\kts\tmp_skill_test\`)에서만 두 영상 스킬을 시험한다 — A. `explainer-video`로 `척척파라오`용 20~30초 부동산 브리핑(`맹지란?`) 1편, B. `hyperframes`로 `더통역` 20초 홍보 숏츠 1편을 실제 1080p MP4로 렌더하고, 설치 난이도·렌더 시간·한국어 품질·수정 편의성·유료 제약·결함을 실측한 비교 보고서를 남긴다. 라이브 사이트·기존 앱 코드·배포는 한 줄도 건드리지 않는다.**

원칙 다섯:

1. **라이브 0 · 기존 앱 코드 0 · 배포 0** — 저장소에서 새로 쓰거나 바꾸는 것은 결과 보고서·프레임 PNG·`ops/status.json`·`ops/brief/2026-12-24.md`·`지시서큐/README.md`·이 지시서 `완료/` 이동뿐.
2. **격리 폴더 밖으로 나가지 않는다** — 설치는 `C:\kts\tmp_skill_test\` 아래에서만. 전역 `npm i -g` 0 · `npx skills add`에 `-g` 0 · 시스템 PATH·Node·Python 영구 변경 0(부족하면 로컬 포터블을 **그 터미널에서만** `$env:Path` 앞에 붙여 쓴다).
3. **외부 전송·계정·결제 0** — HeyGen 로그인·`share`·`publish`·`cloud render`·`hyperframes events`/`--skill=`·`usage`·텔레메트리(`DISABLE_TELEMETRY=1`)·업로드 0 · 유료 API 호출 0.
4. **지어낸 수치 0** — 모든 숫자는 명령 출력·`ffprobe`·파일 크기·시계에서 나온 실측만. 못 잰 것은 `못 쟀음(사유)`으로 적는다.
5. **MP4는 저장소에 커밋하지 않는다** — 영상은 `C:\kts\tmp_skill_test\out\`에만 두고 보고서에는 로컬 경로·`ffprobe` 값만. 한글 확인용 프레임 PNG 2~4장(각 ≤300KB)만 `output/053_영상스킬시험_20261224/`에 커밋(선택).

---

## 1. 범위 · 손대지 않는 것

| 구분 | 파일 |
|---|---|
| **신규(저장소)** | `CLAUDE_RESULT_20261224_영상스킬2종_explainer_hyperframes_시험.md` · `output/053_영상스킬시험_20261224/*.png`(프레임 2~4장, 각 ≤300KB) |
| **수정 허용** | `ops/status.json`(트랙 1줄) · `ops/brief/2026-12-24.md`(한 줄) · `지시서큐/README.md` · 이 지시서를 `지시서큐/완료/`로 이동 |
| **수정 0 (절대)** | 배포되는 사이트 파일 전부 — `index.html` · `listing2/*` · `thetongyeok/*` · `bungee/*` · `guide/*` · `functions/*` · `master.js` · `shared/*` · `catalog.json` · `ops/index.html` · `sitemap.xml` · `robots.txt` |
| **저장소 밖(로컬)** | `C:\kts\tmp_skill_test\explainer-video\` · `C:\kts\tmp_skill_test\hyperframes\` · `C:\kts\tmp_skill_test\out\` · 스킬 설치 폴더(격리 폴더 안) |
| **외부 0** | 결제 0 · 계정 로그인 0 · 업로드·공유 0 · 텔레메트리 0 · 유료 LLM·영상 API 0 |

- 저장소 안에 `tmp_skill_test`를 만들지 않는다. 저장소가 `C:\kts\oneclick`이면 격리 폴더는 `C:\kts\tmp_skill_test\`(저장소 밖)다.
- 커밋 전 `git diff --stat` → 위 「수정 0」 0건인지 눈으로 확인. 0건이 아니면 커밋하지 않는다.
- `git status`에 격리 폴더·영상 파일이 보이면 커밋하지 말고 그대로 보고한다.

---

## 2. 먼저 — PC 환경 실측 (두 시험 공통)

PowerShell에서 아래를 실행해 **출력 그대로** 보고서 표에 적는다.

```powershell
node -v
npm -v
git --version
ffmpeg -version | Select-Object -First 1
ffprobe -version | Select-Object -First 1
python --version
npx skills list          # 시작 전 스킬 목록(전역 오염 비교용)
```

- **Node가 `v22.19.0` 미만이면** — `hyperframes`(≥22.19)·`npx skills`(≥22.20)가 안 된다. ① 시스템 Node 교체 금지(관리자 권한·다른 자동실행기 영향). ② 공식 Node 22 LTS Windows zip을 `C:\kts\tmp_skill_test\node22\`에 풀고 **그 터미널에서만** `$env:Path = "<풀린폴더>;$env:Path"`로 앞에 붙여 진행한다(지속 PATH 변경 0). ③ 그래도 막히면 그 부분만 `보류(사유)`로 적고 다른 시험을 이어 간다.
- **ffmpeg/ffprobe가 없으면** — 같은 방식으로 공식 빌드 zip을 `C:\kts\tmp_skill_test\ffmpeg\bin\`에 풀고 `$env:Path` 앞에만 붙인다. hyperframes는 `HYPERFRAMES_FFMPEG_PATH`·`HYPERFRAMES_FFPROBE_PATH`로도 가리킬 수 있다. 시스템 설치 0.
- 시작 전·후 `npx skills list`(또는 스킬 폴더 목록)를 비교해 **전역에 추가된 것 0건**임을 보고서에 적는다(격리 폴더 안 `.agents/skills/`만 늘어야 한다).
- 두 시험 어느 쪽이든 설치~첫 렌더까지 **30분 안에 안 풀리면** 막힌 지점·에러 원문·시도한 우회를 적고 다음 시험으로 넘어간다(큐 원칙: 멈추지 않는다).

---

## 3. 시험 A — `doorlessai/explainer-video` (척척파라오 20~30초 부동산 브리핑)

### 3-1. 설치 (격리 폴더)

```powershell
New-Item -ItemType Directory -Force C:\kts\tmp_skill_test\explainer-video | Out-Null
cd C:\kts\tmp_skill_test\explainer-video
$env:DISABLE_TELEMETRY = "1"
npx skills add doorlessai/explainer-video --skill explainer-video -a claude-code
git clone --depth 1 https://github.com/doorlessai/explainer-video.git engine
cd engine
npm install
node core/cli.mjs list
```

- README 공식 방식 두 가지 중 위(스킬 설치 + 클론)를 먼저, 막히면 수동(`skills/explainer-video`를 격리 폴더의 `.agents/skills/explainer-video`로 복사·연결)으로. **어느 길을 택했는지·막힌 곳·소요(초)·디스크(MB)**를 적는다.
- `npx skills add`가 전역 폴더에 쓴다면 그 사실을 그대로 적는다(지우지 않는다).
- `npm install`이 Chrome을 따로 내려받지 않는다 — 시스템 Chrome(`CHROME_PATH` 또는 기본 경로)을 쓴다. Chrome이 없으면 그 사실을 적는다(Edge `msedge.exe`를 `CHROME_PATH`로 넣어 되는지도 시도해 볼 것 — 되면 적는다).

### 3-2. 샘플 1편 — `맹지란?` (20~30초 · 9:16 우선)

- 대상: `척척파라오`용 가벼운 정보형 1편. 스타일은 `list`에서 부동산·지도·데이터 설명에 맞는 것 1개를 골라 ID를 적는다. 새 스타일을 만들지 말고 기존 `styles/<id>/demo/index.html`을 본떠 **우리 대본**으로 만든다.
- 대본 초안(그대로 쓰거나 시간에 맞게 줄여도 됨 · **숫자·통계·단정 수치를 넣지 않는다**):
  1. `맹지 — 도로에 닿지 않은 땅` / 내레이션: "땅이 있어도 길이 없으면 쓸 수 없습니다."
  2. `서류상 길과 실제 길은 다릅니다` / "지적도에 도로가 있어도 현황이 다르면 맹지입니다."
  3. `맹지로 확인되면 건축·개발이 막힙니다` / "출입로를 먼저 확인해야 합니다."
  4. `확인 순서: 지적도 → 현황 도로 → 진입로`
  5. `척척파라오 — 땅 볼 때 길부터 봅니다`
- 결과물: `C:\kts\tmp_skill_test\out\explainer-video\맹지_9x16_1080p.mp4`(+ `--poster` 1장). 시간이 남으면 같은 대본 `--aspect 16:9`도 뽑아 시간을 비교(선택).
- 렌더(예):

```powershell
node core/build-film.mjs <style-id 또는 편집한 html> --aspect 9:16 --fps 30 `
  --out C:\kts\tmp_skill_test\out\explainer-video\맹지_9x16_1080p.mp4 `
  --poster C:\kts\tmp_skill_test\out\explainer-video\맹지_poster.webp
```

- **음성**: `tts_align.py` 프리셋에 한국어가 없다. ① `edge-tts`(인터넷 필요)로 가려면 `--voice ko-KR-SunHiNeural`(여) 또는 `ko-KR-InJoonNeural`(남)을 직접 넘긴다(`edge-tts --list-voices`로 이름 실측 확인). ② 안 되면 `--no-voice`로 자막·화면만 렌더하고 그 사실을 적는다. Windows 오프라인 폴백은 무음이다.
- **한글 확인**: `ffmpeg -y -ss 2 -i <mp4> -frames:v 1 <out>\frame_02s.png`처럼 프레임 2~3장(0.5초·중간·끝)을 뽑아 □(두부)·깨짐·잘림·겹침을 눈으로 본다.
- `node core/render/readcheck.mjs <html> --aspect 9:16` 결과(통과/지적)와 `ffprobe -v error -show_entries stream=width,height,r_frame_rate,codec_name -show_entries format=duration,size -of json <mp4>` 값을 적는다.

### 3-3. 실측 체크 (보고서 표 그대로)

| 항목 | 잴 것 |
|---|---|
| ① 설치 난이도·필요 도구 | 실제 필요했던 것(Node 버전·ffmpeg·Chrome·Python·edge-tts) / 명령 수·막힌 곳 / 설치 소요(초) / 디스크(MB) |
| ② 렌더 시간 | 1080×1920 · 20~30초 · 30fps 렌더 **wall-clock(초)** — readcheck·TTS·mix·encode 구간별 / 출력 크기(MB) / ffprobe(해상도·fps·길이·코덱) |
| ③ 한국어 | 글꼴 깨짐(□) 0/있음 · 잘림·겹침 · 자막 줄바꿈 · 실제 그려진 글꼴(알 수 있으면) · 프레임 PNG 경로 |
| ④ 실제 품질 | AI 생성비 $0 기준으로 `565`(돈 아까운가·목적 달성) 한 줄 평 + 5점 |
| ⑤ 에러·주의 | 에러 원문(요약) · 우회 · 라이선스(MIT) · SKILL.md의 OpenSpeaker·Renoise AI **추천 링크는 산출물·보고서에 넣지 않는다** |

---

## 4. 시험 B — `heygen-com/hyperframes` (더통역 20초 홍보 숏츠)

### 4-1. 설치 (격리 폴더)

```powershell
New-Item -ItemType Directory -Force C:\kts\tmp_skill_test\hyperframes | Out-Null
cd C:\kts\tmp_skill_test\hyperframes
$env:DISABLE_TELEMETRY = "1"
npx skills add heygen-com/hyperframes --skill hyperframes --skill hyperframes-cli --skill hyperframes-registry --skill media-use -a claude-code
npx hyperframes doctor --json
npx hyperframes browser ensure
```

- `npx skills add`는 **`--skill`을 적지 않으면 10종 전부** 깔린다 → core 4개만. `-g` 금지.
- `npx hyperframes doctor --json`의 `ok`와 Node·FFmpeg·FFprobe·Chrome·CPU·Memory·Disk 줄을 보고서에 적는다. Chrome이 없으면 `browser ensure`가 내려받는다 — **내려받은 크기·시간**을 적는다.
- **금지 명령(외부 전송·계정·유료)**: `hyperframes events …` · `--skill=hyperframes` 플래그 · `auth login` · `share` · `publish` · `cloud render` · `usage` · `feedback`. SKILL.md가 시키더라도 이 시험에서는 돌리지 않고, 그 이유(외부 전송은 대표님 승인)를 한 줄 적는다.

### 4-2. 샘플 1편 — `더통역` 20초 세로 숏츠 (1080×1920 · 30fps)

```powershell
npx hyperframes init short --skip-skills --resolution portrait --non-interactive
# 또는 예시 템플릿: npx hyperframes init short --skip-skills --resolution portrait --example product-promo --non-interactive
cd short
```

- 대본 초안(20초 · 4~5컷 · **핵심 문구 3개는 글자 그대로**: `9,900원 1회 결제` · `첫날 하루 전체 기능 체험` · `스위치 하나`):
  1. (0~3초 · 첫 프레임부터 훅) `외국인 손님, 말이 안 통할 때` → `스위치 하나`
  2. (3~8초) `스위치 하나 — 누르면 내 말, 다시 누르면 상대 말`
  3. (8~13초) `첫날 하루 전체 기능 체험`
  4. (13~18초) `9,900원 1회 결제`
  5. (18~20초) `더통역 — 내 이어폰·상대 스피커 통역`
- **금지어 — 프로젝트 파일 전체에서 0건 확인**(PowerShell):

```powershell
Get-ChildItem -Recurse -File | Select-String -Pattern '좌우 분리|동시통역'
```

  - `좌우 분리` · `동시통역`(=`602` 특허 회피명에서 뺀 말) 절대 금지.
  - 그 밖에 `무료` · `무제한` · `100%` · `보장` · `확실` · 타사 상호 금지. `부가세 별도`는 화면에 쓰지 않는다(051: 화면엔 `9,900원`만).
- **한글 글꼴**: 번들 글꼴은 라틴만이다(표 11). `assets/fonts/`에 OFL 한글 woff2(예: Noto Sans KR — 라이선스 파일 동봉)를 넣고 그 파일을 쓰는 CSS에 `@font-face`를 단다. `local('Malgun Gothic')`만 쓰면 lint 경고 `font_face_local_only`가 뜨고 이 PC 밖에서는 못 쓴다 → 파일로 넣는다. 글꼴 파일을 못 구하면 `local()`로 렌더하고 경고·사실을 적는다.
- 계약은 표 10 그대로: root `data-duration="20"` `data-width="1080"` `data-height="1920"` · 모든 등장 요소 `class="clip"` + `data-start`·`data-duration` · `window.__timelines["<id>"] = tl` · `Date.now()`·`Math.random()`·fetch·타이머·`repeat:-1` 금지 · 글자는 `check`가 알려 주는 safe zone 안에.
- 검사 → 렌더:

```powershell
npx hyperframes check --json
npx hyperframes render -o C:\kts\tmp_skill_test\out\hyperframes\더통역_20s_9x16.mp4 --quality looks --fps 30
```

- `render`가 찍는 요약 둘째 줄(예: `beginframe capture · software gpu · compile …s · setup …s · capture …s · encode …s`)과 출력 크기(MB)를 그대로 적는다.
- 프레임 확인: `ffmpeg -y -ss 1 -i <mp4> -frames:v 1 <out>\frame_01s.png` 등 3장(첫 프레임·중간·가격 컷) + `ffprobe` 값.
- 선택: `npx hyperframes preview --background --no-open`으로 스튜디오가 뜨는지(기본 포트 3002) 확인하고 끝나면 `npx hyperframes preview --stop`.
- **양산 시험(⑤)**: 두 번째 문구 세트(`스마트 오더` 20초 — 초기 세팅 99,000원 · 월 9,900원 · 테이블 20개까지 · QR 주문)로 **문구만 바꿔** 같은 틀을 한 번 더 렌더해 1편당 걸린 시간을 잰다(시간이 없으면 바꿀 파일 목록·바꾼 줄 수만 세어 적는다). `스마트 오더` 문구도 금지어 목록은 같다.

### 4-3. 실측 체크 (보고서 표 그대로)

| 항목 | 잴 것 |
|---|---|
| ① 설치 난이도·필요 도구 | Node 22.19+ 여부 · FFmpeg/FFprobe · 번들 Chrome 내려받기(크기·시간) · `doctor` 결과 · 설치 소요(초) |
| ② 렌더 시간 | 20초 1080×1920 30fps **wall-clock(초)** — render 요약의 compile/setup/capture/encode · 출력 크기 · ffprobe |
| ③ 한국어 | 깨짐·겹침·safe zone 벗어남(`check` 경고 수) · 쓴 글꼴(@font-face 파일명) · 프레임 PNG |
| ④ 유료·제약 | 로그인 없이 로컬 렌더만으로 끝까지 되는가 · 유료(HeyGen Pro $25/월·cloud render·share/publish·media-use 아바타·음성) 없이 어디까지 되는가 · 텔레메트리를 껐을 때 외부 요청이 남는가 |
| ⑤ 양산성 | `더통역`·`스마트 오더` 20초 숏츠를 같은 틀로 문구만 바꿔 반복 제작할 수 있는가 — 템플릿 구조 · 바꿀 파일 수 · 1편당 실제 걸린 시간으로 판단 |

---

## 5. 비교 결론 (보고서에 반드시 — 표 + 한 줄)

| 항목 | A `explainer-video` | B `hyperframes` |
|---|---|---|
| 설치 난이도(필요 도구·명령 수·소요) | 실측 | 실측 |
| 1080p 렌더 속도(1편 wall-clock·초/초영상) | 실측 | 실측 |
| 한국어 품질(글꼴·자막·깨짐·TTS) | 실측 | 실측 |
| 수정 편의성(한 줄 바꿔 다시 뽑기: 시간·바꿀 파일) | 실측 | 실측 |
| AI 생성비(유료 호출 0이었는지) | 실측 | 실측 |
| 유료·제약·외부전송 | 실측 | 실측 |
| 추천 용도 | 실측 근거로만 | 실측 근거로만 |
| 결함 목록 | 실측 | 실측 |

- "무엇을 어디에 쓸 것인가" **한 줄 제안**과 "어느 것이 대표님 결정이 필요한가"를 적는다. 근거가 모자라면 결론을 유보하고 모자란 부분을 적는다.
- 두 스킬 모두 `AI 생성비 $0`(로컬 렌더)라는 주장을 **이번에 유료 호출 0으로 실제 확인했는지** 따로 적는다.

---

## 6. 완료 처리

- 결과 보고서 `CLAUDE_RESULT_20261224_영상스킬2종_explainer_hyperframes_시험.md` — **① 기준 틀 ② 조심한 것 ③ PC 환경 실측 ④ A 결과(표+프레임) ⑤ B 결과(표+프레임) ⑥ 비교표·결론 ⑦ 로컬 산출물 경로(MP4·프로젝트 폴더) ⑧ 전역 오염 0 증거 ⑨ 남은 일·대표님 결정 필요**.
- 이 지시서 → `지시서큐/완료/` 이동 · `지시서큐/README.md` 대기·완료 줄 갱신.
- `ops/status.json` tracks에 추가:

```json
{"id":"z1224d053","name":"053 영상 스킬 2종 시험(explainer-video·hyperframes)","state":"완료","date":"2026-12-24","url":"","src":"CLAUDE_RESULT_20261224_영상스킬2종_explainer_hyperframes_시험.md","note":"explainer-video 맹지 9:16 · hyperframes 더통역 20초 · 실측 비교표 · MP4 저장소 0"}
```

  (실제 결과에 맞게 `note`만 다듬는다. 막힌 시험은 `보류`로 적는다.)
- `ops/brief/2026-12-24.md` 한 줄.
- 커밋 메시지: `053 영상 스킬 2종 시험 — explainer-video(맹지 9:16) · hyperframes(더통역 20초)`
- 마지막에 `git status` · `git diff --stat`로 **사이트 파일 0건 · MP4 커밋 0건** 확인.
