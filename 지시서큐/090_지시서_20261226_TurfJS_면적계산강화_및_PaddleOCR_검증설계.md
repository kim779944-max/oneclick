※ 라이브러리·API 사용 부분은 context7로 최신 문서 확인 후 작성할 것
※ 영구 검수 헌법(565): 손님이 돈 주고 사서 사용할 때 돈이 아까워야 하고, 산 목적을 바로 해결할 수 있어야 함
※ 변경 금지(609): 기존 잘 도는 기능·레이아웃(054 면적그리기 5/5 통과분·다른 화면 전부)은 건드리지 말고 요청 범위만 최소 변경

# 지시서 090 — `/area/` Turf.js 측지면적·겹침 검사·둘레 강화 + PaddleOCR 로컬 정확도 검증 설계 — 2026-12-26

> **필수 규칙 (모든 코드·지시서 공통)**
> ※ 라이브러리·API 사용 부분은 context7로 최신 문서 확인 후 작성할 것
> ※ 565 영구 검수 헌법: 손님이 돈 주고 사서 사용할 때 돈이 아까워야 하고, 산 목적을 바로 해결할 수 있어야 해
> ※ 609 원칙: 기존 잘 도는 기능·레이아웃 건드리지 말고 요청 범위만 최소 변경할 것
> ※ 이 지시서는 **라이브 1차 범위(Turf.js)** 와 **로컬 시험만(PaddleOCR)** 이 섞여 있습니다. §1 범위표에서 허용한 파일 밖은 한 글자도 고치지 않습니다. PaddleOCR 로 저장소·라이브·유료 서버를 건드리면 불합격입니다.

> **출처**: 적립 `667` (2026-12-26 17:46 대표님 확인) — 써니 깃허브 오픈소스 8종 목록 중 **2종만 선별 보관** · 대표님 `[#155909] 그거 지시서 써서줘 내가 코드시키게`
> - ① **`Turf.js`** (MIT · 브라우저 JS · 서버 0): `/area/` 여러 필지 면적 계산 강화 — **정확한 측지면적 ㎡/평** · **선택 필지 합집합/겹침 검사** · **둘레(선택)** · **훗날 도로 접촉/맹지 도우미 자리**
> - ② **`PaddleOCR`** (Apache-2.0 · Python/서버 OCR): **라이브 수정 0 · 유료 서버 생성 0** — 코드 PC(`DESKTOP-02`)에서 **로컬 정확도 비교 시험(POC)** 만. 실제 한국어 등기부·계약서·문자 캡처 1~3장으로 기존 길(제미나이 비전 `/api/area-ocr` · 기기 안 tesseract.js)과 한글·숫자 정확도, 속도, RAM/CPU, 설치 용량을 같은 표로 비교 → `ops/brief/` 또는 결과 보고서에 **go/no-go 숫자**를 남긴다.
> - 667 원문 취지: Turf.js = "서버 없이 브라우저 JS로 바로 동작 → 추후 `/area/` 여러 필지 합계·맹지(길 닿음) 계산 강화에 활용 가능" · PaddleOCR = "한국어 등기부·계약서·문자 캡처 OCR 정확도 상위 → 추후 OCR 전용 서버 열 때 1순위로 기존 OCR과 정확도·비용 비교 후 연결". **지금은 서버를 열지 않는다.**
> **실측: 2026-12-26 17:45 KST · `main` HEAD `d6dca86`** (`area/index.html` **2,266줄 · 129,096B · sha1 `3e09d086db2e…`** · `b6ae48e` 이후 이 파일 변경 0 · `지시서큐/` 대기 0 · 최신 완료 `089`) → 이 지시서가 **`090`** (066~088 없음 · `090` 미사용 확인)
> **라이브**: https://autooneclick.com/area/ · https://autooneclick.com/ (루트 · 이 지시서 수정 0)

| # | 확인한 것 | 실측값 (2026-12-26 · `main` `d6dca86` 소스 `area/index.html`) |
|---|---|---|
| 1 | 파일·구조 | `area/index.html` **2,266줄 · 129,096B** · ES5 `var` IIFE 한 파일, 빌드 도구 없음 · `#app` 최대 460px · 딥네이비(`#0A1128`)·오렌지(`#FF6B00`) · 지도 `<canvas id="map">` 760×700. 로드 스크립트: `/shared/gov.js`·`../master.js`·`/shared/recent-addr.js`·`/shared/kts-parcel.js`·`/shared/kts-set1.js`(2~6줄) · `../v/ktspdf.js`(363) · `/shared/jibun-bulk.js?v=20261225a`(364) · `/shared/pwa-install.js`(2265) · tesseract.js@5.1.1 CDN(1516~1517 · 지연 로드). **Turf.js 0건** |
| 2 | 지금 면적 계산 | `ringAreaAbs(rings,latC)` **533~543** — `mPerLat=111132`, `mPerLon=111320*cos(latC)` **등장방형(평면) 근사** + shoelace. 모든 ring 을 한 합에 넣고 마지막 `Math.abs(s/2)` · 호출은 `featToItem()` **564줄 한 곳**(`area:ringAreaAbs(rings,latC…)`) · 결과는 `item.area` 에 저장. **측지면적 아님** |
| 3 | 지적도 도형 처리 | `featToItem` **555~566** · `bboxOf` **577~585** · `parcelAt` **544~554** · `parcelRange` **586~598** — `Polygon`·`MultiPolygon` 모두 `rings` **평탄 배열**로만 저장(어느 링이 외곽/구멍인지·어느 폴리곤인지 구분 소실). `bb`(minx·miny·maxx·maxy) 저장. **원본 GeoJSON geometry 는 버림** |
| 4 | 선택 필지 구조 | `selAdd` **1007~1026** → `S.sel[pnu]={pnu,jibun,jm,jmokHint,addr,rings,area,bb,state,group}` · `landInfo(pnu)` **599~665** → `official`(토지대장 공부면적) · `infoPnu(pnu)` **666~** → `yongdo,unit,year` · `parcelAt`/`parcelRange`/`addOne` 이 `featToItem` 공용 |
| 5 | 합계·표시 규칙 | `sumOf` **1033~1044** — `a = it.official \|\| it.area \|\| 0` (**공부면적 우선, 없으면 도면면적**). `inA`(공부만)·`inD`(도면만)·`inS`(혼합 합계)·`inVal`·`noVal` · `paintSum` **1045~1052**(`#sumT` 325): 전체/포함/제외/차이(전체−포함) 4행 + 공시지가 총액 · `paintList` **1053~1088**: 줄마다 `공부`/`도면` 태그·`(도면 N㎡)` · `pyeong` **432** = `Math.round(m2/3.305785)` · 상단 `#tA`·`#tP` 322 · 안내 `#areaNote` **327** |
| 6 | A4 조서 | `sheetRows` **1626~1636** · `sheetLayout` **1655~1670** — `W=1240 H=1754 M=54 rh=50 hh=50 totalH=50 gap=22 footH=64` · 1쪽에 다 들어가면 1장, 넘치면 `limN=26`씩 2쪽부터(33필지=2장) · `drawAreaSheet` **1679~1841** — 제목 `필지 면적 조서` · `참고용 · 법적 효력 없음` · 열 8개(주소(동·리) .255 · 지번 .095 · 지목 .065 · 용도지역 .175 · 면적(㎡) .11 · 평 .065 · 공시지가(원/㎡) .12 · 공시지가 총액(원) .115) + 그룹 .07 · `합계 N필지` 행 · 꼬리말 2줄 · `필지별 면적 구성` 막대 · `작성·확인란` · `autooneclick.com/area/` · `@media print` **226~232** (`@page{size:A4 portrait;margin:0}` · `#printSheet img` 210×297mm `break-after:page`) |
| 7 | 미리보기·저장·인쇄 | `openSheet` **1843~1855** → `buildAreaSheets` **1672~1678** → `PV.cvs` · `pvShow` **1856~1862** · `#pv` 351 · `#pvInfo` `210×297mm · A4 N장` · `saveSheetPng` **1873~1889** · `saveSheetPdf` **1899~1909**(`KTS_PDF.build`) · `printSheet` **1910~1918** |
| 8 | 054 기능 (회귀 금지) | **사진 1방 인식** `bVisionRun` **1448~1478** → `POST /api/area-ocr`(`functions/api/area-ocr.js` · 제미나이 비전 · 최대 5장 · 장 4MB · 총 12MB · 하루 기기 10 / IP 20 · 응답 `{ok,model,ms,rows:[{no,ri,jibun,jm,jmok,areaM2,owner,unread}]}`) → 실패 시 `bOcrWorker` **1529~1550**(tesseract.js@5.1.1 kor) · **원문 파싱** `bParse` 1357 → `KTS_JIBUN.parse`(`shared/jibun-bulk.js` · `BULK_MAX=60`) · **그룹 칩** `gChips` 402 · `gToggle` 409 · `paintGroups` 415~422 · `#gchips` 295 · 클릭 2057 · **URL 공유** `shareState` **2136~2149**(`{v:1,b,p,o,g,gl,m}` · 소유자 이름·메모·좌표·공시지가 없음) → `shareEnc` **2153~2156**(deflate-raw+base64url) → `?s=` · `shareOpen` **2192~2231** · `SHARE.max=2000` 2133 |
| 9 | 테스트 훅(지금) | `__KTS_BULK` 2250 · `__KTS_AREA` 2251 · `__KTS_SHEET` 2252 · `__KTS_SHEETPAGES` 2253 · `__KTS_LABELS` 2254 · `__KTS_OCRROWS` 2255 · `__KTS_OCRSTATE` 2256 · `__KTS_GROUPCHIPS` 2257 · `__KTS_SHARELINK` 2258 · `__KTS_DECODE` 2259 · `__KTS_PV` 2260 · `__KTS_HIT` 2261 |
| 10 | 기준 표본(054 고정값) | `강원도 원주시 부론면 정산리` 8필지(산106·산106-5·산106-6·산106-2·100·101·94·98) → 공부 합계 **92,066㎡ (27,850평)** · 공시지가 총액 **173,155,430원**. 원문 그대로(제목 강원도 원주시 부론면 / 정산리 / 산106 … 98 답) 붙여넣으면 8필지 인식(054 4.5-1) |
| 11 | 지도·라벨·연동(수정 0) | `paint` 788~939 · `render` 940 · `printMapCanvas` 945 · `unionEdge` 730 · `placeLabels` 768 · `centroid` 965 · `hitTest` 1188 · `inRings` 1198 · `areaPushSet1` 1113~1142(`KtsSet1.put('area',{… page:{img:cv 한 장}})` — 1쪽 그림 유지) · `KtsParcel.bind` 2236(`#navSlope`·`#navGongbu`) |
| 12 | 라이브러리 실측(2026-12-26) | npm: `@turf/area`·`@turf/length`·`@turf/union`·`@turf/intersect`·`@turf/helpers` 모두 **7.5.1 · MIT**(Turf LICENSE `Copyright (c) 2019 Morgan Herlocker`) · esm.sh 번들 크기: area 1,991B · length 4,404B · helpers 4,928B · union 44,160B · intersect 44,186B · union/intersect 가 `polyclip-ts@0.16.8`(unpacked 462,878B · MIT · bignumber.js·splaytree-ts)를 끌어옴 · PyPI `paddleocr` 최신 **3.8.0**(2026-12-03 · Apache-2.0 · Python ≥3.9 · Windows/Linux/macOS · CPU/GPU) |

### 대표님 지시 (원문·취지)

- **`[#155909] 그거 지시서 써서줘 내가 코드시키게`** — 적립 `667` 에서 고른 2종을 코드가 실행할 지시서 1장으로.
- 적립 `667` (2026-12-26 17:46 대표님 확인): 써니 오픈소스 8종 중 **`Turf.js` · `PaddleOCR` 2종만 선별 보관**.
  - `Turf.js` (MIT): "서버 없이 브라우저 JS로 바로 동작 → 추후 `/area/` 여러 필지 합계·맹지(길 닿음) 계산 강화에 활용 가능."
  - `PaddleOCR` (Apache-2.0): "한국어 등기부·계약서·문자 캡처 OCR 정확도 상위 → 추후 OCR 전용 서버 열 때 1순위로 기존 OCR과 정확도·비용 비교 후 연결."
- **취지(지시서 해석)**: ① Turf 는 지금 바로 돈 0원으로 라이브에 넣을 수 있으니 `/area/` 도면면적을 정확하게 + 겹침·둘레를 더한다. ② PaddleOCR 은 **서버가 있어야 하는 물건** — 열지 말고, 먼저 코드 PC에서 **기존 경로와 숫자로만 비교**해 "열 값이 있나"를 판정한다. 결론이 나면 서버 개설 여부는 **대표님 결정**이다.
- 승인 범위는 **이 지시서 1건을 `지시서큐/`에 올리는 것까지**. 실행은 PC `코드`가 큐 규칙(번호 가장 낮은 미완료 1건)대로 집는다.

---

## 핵심 주의 (절대 준수 — 위반 시 불합격)

1. **Turf 만 라이브 / PaddleOCR 은 시험만** — PaddleOCR 관련 코드·의존성·표본·가중치·venv 가 **저장소(`area/**` 의 Paddle 0 · `functions/**` · `shared/**` · `package.json` · `requirements.txt`)에 0건**, 라이브 API 변경 0, **유료 서버·클라우드·계정·결제 생성 0**. PaddleOCR 은 코드 PC 로컬 폴더(저장소 밖)의 venv 에서만.
2. **054 회귀 0** — 사진 1방 인식 · 카톡 원문 그대로 파싱 · 그룹 칩 · A4 다중 페이지 · URL 공유는 한 글자도 손대지 않는다(§4). 다른 화면·파일 수정 0(§1).
3. **Turf 버전 고정 · 가벼운 번들** — 전체 `@turf/turf` 번들 금지. 필요한 모듈만 트리 셰이킹, **`7.5.1` 고정**, 저장소(`area/`) 안에 로컬 사본. MIT 저작권 문구 원문 + 버전 주석을 번들 머리와 `area/TURF-LICENSE.txt` 에 둔다(§2-1). CDN `@latest` 금지.
4. **실패해도 옛 계산** — Turf 로드 실패·예외 시 기존 `ringAreaAbs` 로 자동 폴백. 빈 화면·`NaN`·`0㎡`·`—` 금지, 콘솔 오류 0.
5. **숫자를 섞지 않는다** — 기존 규칙 `공부면적(official) 우선, 없으면 도면면적(area)` 그대로. Turf 는 **`item.area`(도면면적) 자리만** 바꾼다. 정산리 8필지 공부 합계 `92,066㎡ (27,850평)`·`173,155,430원` 이 바뀌면 규칙 위반. `참고용 · 법적 효력 없음` 유지.
6. **개인정보 0** — PaddleOCR 표본 사진·글자(이름·주민번호·계좌·전화·주소)는 저장소(보고서·스크린샷·커밋·채팅)에 0건. 표본은 코드 PC 로컬에만 두고 파일명은 `sample1.jpg` 식 익명. 보고서엔 집계 숫자만.
7. **남의 파일 금지** — `kakao/index.html`(**지금 다른 작업이 수정 중 — 건드리면 덮어쓴다**) · `kakao/**` · `listing2/v2/` · `theform/` · `tour/3d/` · `functions/**` · `shared/**` · `gongbu/` · `slope/` · `diag/` · `catalog.json` · `products.js` · 루트 `index.html` 는 **수정 0**.

---

## 0. 한 줄 정의

**`/area/` 의 도면면적 계산을 평면 근사(`ringAreaAbs`)에서 Turf.js 측지면적(`@turf/area` 7.5.1)으로 바꾸고 — 선택 필지가 서로 겹치면 겹침 쌍·겹친 면적·합집합 면적을 정직하게 알려 주고 — 필지별 둘레(선택 표시)와 훗날 도로 접촉/맹지 도우미 자리를 만든다. PaddleOCR 는 저장소·라이브에 아무것도 넣지 않고, 코드 PC 에서 실사진 1~3장으로 기존 경로(제미나이 비전 `/api/area-ocr` · 기기 tesseract.js)와 한글·숫자 정확도·속도·RAM/CPU 를 같은 표로 비교해 go/no-go 숫자만 보고한다.**

원칙 다섯:

1. **가볍게** — 트리 셰이킹 최소 번들만. core(면적·둘레)는 첫 로드, 겹침 검사(union·intersect → polyclip-ts)는 **선택 2필지 이상일 때만 지연 로드**.
2. **같은 규칙** — `공부면적 우선, 없으면 도면면적` 그대로. Turf 는 `item.area`(도면)만.
3. **정직** — 겹침이 없으면 새 문구 0. 겹침·실패가 있을 때만 사실만 적는다.
4. **되돌리기 쉬움** — 새 파일 2~3개(번들·LICENSE) + `area/index.html` 한 파일만. `git revert` 한 번으로 원복.
5. **시험은 격리** — PaddleOCR POC 는 코드 PC 로컬 venv·로컬 폴더. 저장소·라이브·서버 변경 0.

---

## 1. 범위 · 손대지 않는 것

| 구분 | 파일 |
|---|---|
| **수정 (이 지시서 · Turf)** | `area/index.html` 한 파일 |
| **새 파일 (허용 · Turf)** | `area/turf-lite.min.js`(면적·둘레) · `area/turf-overlap.min.js`(union·intersect·도로 도우미 — 지연 로드) · `area/TURF-LICENSE.txt`(MIT 원문+버전) — 이름은 예시, **2~3개** |
| **수정 허용 (기록)** | `ops/status.json`(트랙 1줄) · `ops/brief/2026-12-26.md`(한 줄) · `지시서큐/README.md` · `CLAUDE_RESULT_20261226_TurfJS_면적계산강화_PaddleOCR_정확도검증.md`(새 결과 보고서) · 이 지시서 → `지시서큐/완료/` 이동 |
| **수정 0** | `kakao/index.html`(다른 작업이 현재 수정 중) · `kakao/**` · `diag/**` · `listing2/**` · `theform/**` · `tour/3d/**` · `functions/**` · `shared/**` · `gongbu/**` · `slope/**` · `catalog.json` · `products.js` · `detail.html` · 루트 `index.html` · `contract/**` · `bizcard/**` · `land-report/**` · `ops/index.html` |
| **저장소 밖 (로컬 POC 만)** | 코드 PC 로컬 시험 폴더(예: `scratch_090\paddle_poc\`) — venv·표본·출력. **git 에 0바이트** |

- 스크립트 캐시 무효: 새 번들 주소에 `?v=20261226a` (예: `<script src="./turf-lite.min.js?v=20261226a"></script>` · 지연 로드 `./turf-overlap.min.js?v=20261226a`).
- core 스크립트는 `area/index.html` **364줄(`/shared/jibun-bulk.js`) 뒤·365줄 `<script>` 앞**에 한 줄 추가하는 식 — 메인 IIFE 보다 먼저 `window.KTS_TURF` 가 준비되게.
- `shared/` 에 넣지 않는다 — `/area/` 전용. 이 지시서는 `area/` 밖 라이브 수정 0(보고서·상황판·README 기록 제외).

---

## 2. Phase 1 — Turf.js (라이브 `/area/`)

### 2-1. 버전 고정 · 최소 번들 · MIT 표기

- **버전 고정(2026-12-26 npm 실측)**: `@turf/area@7.5.1` · `@turf/length@7.5.1` · `@turf/union@7.5.1` · `@turf/intersect@7.5.1` · `@turf/helpers@7.5.1` — 모두 MIT.
- **쓰는 함수만 (권장 구성)**:
  - core 번들 `area/turf-lite.min.js`: `area`(`@turf/area`) · `length`(`@turf/length`) · `polygon`·`multiPolygon`·`lineString`·`featureCollection`(`@turf/helpers`) — 이 정도만.
  - lazy 번들 `area/turf-overlap.min.js`: `union`(`@turf/union`) · `intersect`(`@turf/intersect`) · `area`(공용 또는 사본) (+ 훗날 도로 도우미용 `booleanIntersects`/`booleanTouches` — §2-5) — union·intersect 가 `polyclip-ts`(unpacked 462,878B · bignumber.js·splaytree-ts)를 끌어오므로 **처음부터 받지 않는다** — **선택(in) 필지가 2개 이상이 될 때만** `import()` 또는 `<script>` 동적 삽입으로 받는다.
- **금지**: `@turf/turf` 전체 번들(수백 KB~MB) · `@latest`/버전 없는 주소 · CDN 만을 유일한 출처로 쓰기. 사이트 기존 원칙(three.js 처럼 **로컬 사본 우선** — `shared/three.module.min.js` 전례)대로 번들을 저장소 `area/` 에 넣는다. 빌드는 코드 PC 에서 미리(`npx esbuild --bundle --minify --format=iife --global-name=KTS_TURF` 등 — const 이름은 예시) — 사이트에 빌드 도구를 추가하지 않는다. 빌드 명령·원본 import 목록은 보고서에 짧게.
- **크기 기준(보고서에 실측 바이트·gzip)** — 2026-12-26 esm.sh 실측(area 1,991B · length 4,404B · helpers 4,928B · union 44,160B · intersect 44,186B)이니 이 아래로 나오는 게 정상:
  - core `area/turf-lite.min.js`: **≤ 50KB** min · gzip **≤ 20KB**.
  - lazy `area/turf-overlap.min.js`: **≤ 200KB** min · gzip **≤ 80KB**.
  - 넘으면 필요한 함수만 남긴다(장식용 helper·전체 모듈 금지).
- **MIT 표기(필수)** — ① 번들 머리 주석 한 줄: `/*! @turf/area@7.5.1 · @turf/length@7.5.1 · @turf/union@7.5.1 · @turf/intersect@7.5.1 — MIT (c) 2019 Morgan Herlocker — https://github.com/Turfjs/turf */` ② `area/TURF-LICENSE.txt` 에 MIT 전문 원문 그대로:
  ```
  The MIT License (MIT)

  Copyright (c) 2019 Morgan Herlocker

  Permission is hereby granted, free of charge, to any person obtaining a copy of
  this software and associated documentation files (the "Software"), to deal in
  the Software without restriction, including without limitation the rights to
  use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
  the Software, and to permit persons to whom the Software is furnished to do so,
  subject to the following conditions:

  The above copyright notice and this permission notice shall be included in all
  copies or substantial portions of the Software.

  THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
  IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
  FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
  COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
  IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
  CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
  ```
- **로드 실패 폴백**: `window.KTS_TURF`(core) 가 없거나 `area()` 가 예외를 던지면 **기존 `ringAreaAbs`(533~543)** 그대로 — 숫자가 달라지지 않게 조용히 폴백(콘솔 오류 0, 경고 1줄 허용). lazy 번들 실패 시 겹침 검사만 조용히 건너뛴다(합계·목록·조서는 정상).

### 2-2. 측지면적 — `ringAreaAbs` 자리 교체

- **바꾸는 곳**: `featToItem` **555~566** · **564줄** `area:ringAreaAbs(rings,latC||…)` → 새 함수 `areaTurf(geom, rings, latC)`(권장 이름 — 문서의 정확한 함수 이름·옵션은 **context7로 최신 @turf/area 7.5.1 문서 확인**). `selAdd` 1007~1026 은 `item.area` 를 그대로 받으므로 손대지 않는다.
- **GeoJSON 보존(필수)**: 지금 `featToItem` 은 `gm.coordinates` 를 **평탄한 `rings` 배열**로만 저장해 외곽/구멍·다중 폴리곤 구분이 사라진다. Turf `area()` 는 **Polygon이면 첫 링=외곽(+), 나머지 링=구멍(−)**, MultiPolygon이면 폴리곤별 합 — 이 구조를 받아야 하므로 **원본 GeoJSON geometry 를 `item.geom`(또는 `item.gj`)에 같이 저장**한다(Polygon `[outer, hole…]` 그대로 · MultiPolygon `[[outer,hole…], …]` 그대로).
  - **링 닫힘 확인**: `@turf/area` 7.5.1 소스는 `coords.length - 1` 로 마지막 점을 건너뛴다(첫 점=마지막 점 가정). VWorld 좌표 링이 닫혀 있지 않으면 **첫 점을 끝에 붙여 닫아**(`closeRing`) 넘긴다 — 안 닫으면 마지막 변이 빠져 값이 틀어진다.
  - 기존 `rings`·`bb`·그리기(`paint` 788~939)·`hitTest` 1188·`inRings` 1198 는 **그대로 쓴다**(손대지 않는다).
- **측지면적**: `area(feature(geom))` → ㎡ (`@turf/area` README: "Calculates the geodesic area in square meters of one or more polygons"). `it.area = Math.round(a*10)/10` 정도로 저장(기존처럼 소수 1자리). `pyeong(m2)` 432 그대로.
- **같은 규칙**: `sumOf` 1033~1044 `a = it.official || it.area || 0` — **공부면적 우선** 유지. Turf 는 `it.area` 만 바꾼다. `inA`(공부)·`inD`(도면)·`inS`(혼합) 의미 그대로.
- **검산(필수 · 보고서에 숫자)**: `정산리` 8필지(§5 시나리오 1) — 필지별 `ringAreaAbs` 값 vs `area(geom)` 값 쌍 + 차이(㎡·%) 표. 8필지 공부 합계 **92,066㎡ (27,850평)**·공시지가 총액 **173,155,430원** 은 **그대로**(공부면적 우선이라 Turf 로 안 바뀜 — 바뀌면 규칙 위반). 도면(지적도) 합계는 Turf 후 값이 정답으로 표시되고, 054 이전 도면 합계와 몇 % 차이 나는지 적는다(예상: 한 자릿수 이하 — 크게 나오면 원인을 적는다).
- **자가검산 훅**: `window.__KTS_TURF_CHECK()` → 고정 사각형 1개(한국 위도 37.5° 부근 경위도 0.001° × 0.001° — 폭 111,320·cos(37.5)·0.001 ≈ 88.36m, 높이 111,132·0.001 ≈ 111.13m → **약 9,818㎡ ± 1%**)로 `area()` 정확도 확인 + 정산리 첫 필지의 `{legacy, turf, official, diffPct}` 반환.
- **기존 훅 유지**: `__KTS_AREA()` 2251 기존 키(`n,out,area,sel,parcels,mode,view,z,edge,hideNum,cx,cy,all,outArea,val,labelsShown,labelsHidden`)와 값 의미 불변 — 새 키(예: `turf:true`) 하나만 추가 가능.

### 2-3. 선택 필지 겹침 검사 · 합집합 면적

- **언제**: 선택 필지(`S.order` 중 `state` 가 `'in'` 인 필지)가 **2개 이상**일 때만 lazy 번들(`turf-overlap.min.js`) 로드 → 겹침 검사. 1개면 아무것도 안 한다(**네트워크 요청 0**).
- **겹침 판정(공식)** — 두 필지 `A`·`B`:
  1. 먼저 `bb`(577~585 상자)가 겹치지 않으면 후보에서 뺀다(빠름).
  2. 후보 쌍은 `intersect(featureCollection([featA, featB]))`(`@turf/intersect` v7 은 **FeatureCollection 하나**를 받는다 — context7로 최신 시그니처 확인) → 결과가 `null` 이거나 결과 면적 `area(res)` 가 **0.01㎡ 미만**이면 "겹침 없음". **경계선만 맞닿은 이웃 필지는 면적 0 — 겹침 아님** (`booleanIntersects` 는 접촉에도 true 라서 면적 0을 꼭 걸러야 한다).
  3. 0.01㎡ 이상이면 `{a: jibun/pnu, b: jibun/pnu, m2: round(면적,1)}` 쌍으로 기록.
- **합집합 면적**: 겹침이 **1쌍이라도 있을 때만** `union(featureCollection(in 필지 geom 전체))` → `unionArea = area(union)`; 도면 합계 `inD` 와 비교 → `dupArea = inD − unionArea`. 겹침이 없으면 union 은 안 부른다(성능).
- **화면(겹침이 있을 때만 — 없으면 새 문구 0)**:
  - `#sumT`(1045~1052 · 325) 아래·목록 위 한 줄 경고 띠(기존 토큰 `--amber`/`--red`만, 새 색 금지): `⚠ 겹치는 필지 N쌍 · 겹친 면적 약 X㎡ (단순합 A㎡ → 합집합 B㎡)` · 누르면 `<details>` 로 쌍 목록 `산106 ↔ 산106-5 · 12㎡`.
  - **합계 숫자는 바꾸지 않는다** — 상단 `#tA`·`#tP`(322) 와 `#sumT` 4행은 지금처럼 "담은 필지의 단순 합계". 겹침 안내 줄에서만 합집합을 보여 준다(기존 합계를 흔들면 054 검산이 깨진다).
  - `#sumT` 요약표에 줄 추가 0.
- **A4 조서**: 겹침이 있을 때만 첫 쪽 꼬리말 위에 한 줄 `겹치는 필지 N쌍 — 겹친 면적 X㎡ 포함` (15px 이하). **겹침이 없으면 054 조서와 같아야 한다**(새 줄·새 칸 0 — `__KTS_SHEET()` 캔버스 비교).
- **훅**:
  - `window.__KTS_OVERLAP()` → Promise `{checked:true|false, pairs:[{a,b,m2}], sumInD, unionArea, dupArea}`.
  - `window.__KTS_OVERLAP_TEST()` → 같은 필지 geom 을 0.0001° 옆으로 복제해 **인위 겹침 1쌍**을 만들고 `pairs.length===1 · dupArea>0` 인지 확인하는 자가검사(실제 쌍은 같은 pnu 로 못 만든다) — 시험 후 원래 목록은 그대로.

### 2-4. 둘레(선택) — 'optional'

- `@turf/length(lineString(바깥 링), {units:'meters'})` — **바깥 링만**(구멍·안쪽 링 제외). MultiPolygon 이면 각 폴리곤 바깥 링 길이 합. (링 닫힘 확인 — §2-2 와 같은 `closeRing`.)
- 표시는 **선택 사항 — 최소 ① 만 해도 합격**:
  - ① `paintList` 1053~1088 각 줄 작은 글씨(용도지역·공시 줄 끝) `· 둘레 1,234m`.
  - ② `#areaNote` 327 에 한 줄 `둘레는 바깥 경계 기준` (또는 생략).
- **A4 조서 표 열은 늘리지 않는다** — 054 열 8개(+그룹 .07)·`합계` 행·그림 그대로. 넣더라도 꼬리말 한 줄만(넣지 않아도 됨).
- `sumOf` 에 `perim` 합을 더해도 되나 **기존 키 변경 0**(새 키만 추가). `__KTS_AREA()` 기존 키 값 변화 0.

### 2-5. 훗날 도로 접촉/맹지 도우미 (이번에는 자리만 — 화면 연결 0)

- **이번에 화면에 맹지 판정을 넣지 않는다** — `/kakao/`·`/slope/`·`/gongbu/` 23칸 `맹지` 와 규칙을 맞춰야 하므로 별도 지시서. 그 화면들 수정 0.
- lazy 번들 export 에 도우미 자리 하나(권장 이름): `contactRoad(parcelGeom, neighbors)` — `neighbors` 는 `parcelRange(b)` 586~598 가 받아 온 주변 필지 중 지목이 `도로(도)` 인 것. `booleanIntersects(parcel, road)`(경계 접촉 포함) 로 접촉 여부만 불리언 반환. **화면 호출 0 · 훅 `window.__KTS_ROAD_HELPER()` 로 함수 존재만 확인**(함수가 없어도 통과).
- 모듈: `@turf/boolean-intersects` 또는 `@turf/boolean-touches`(context7 최신 문서로 어느 쪽이 '경계 접촉'에 맞는지 확인) — lazy 번들에 합친다.
- 다음 과제 메모(보고서): 지목 `도` 필지(`LP_PA_CBND_BUBUN`)로 접촉을 판정하는 자리만 남겼고, 실제 맹지 판정은 `/kakao/` 23칸 맹지 규칙 통일 후.

---

## 3. Phase 2 — PaddleOCR 로컬 정확도 비교 시험 (POC · 라이브 수정 0)

### 3-1. 절대 규칙

- **라이브·저장소 변경 0** — `area/**`(Turf 변경 제외)·`functions/**`·`shared/**` 에 PaddleOCR 관련 코드 0. 새 서버·Cloudflare 함수·KV·환경변수 추가 0. **계정 가입·결제·VPS·클라우드 생성 0.**
- **코드 PC(`DESKTOP-02`) 로컬에서만** — 작업 폴더 예: `scratch_090\paddle_poc\`(저장소 밖). `python -m venv .venv-paddle` 안에 설치. **저장소에 `requirements.txt`·`.venv`·모델 가중치·표본 이미지·출력 이미지가 들어가면 불합격.**
- **표본 개인정보 0** — 실제 등기부·계약서·문자 캡처를 쓰되, 이름·주민번호·계좌·연락처가 있으면 ① 보고서에 절대 안 적는다 ② 표본 파일을 커밋하지 않는다(로컬 파일명 `sample1.jpg`~`sample3.jpg`) ③ 스크린샷은 가린 것만. 보고서 숫자는 `맞은 칸 수 / 전체 칸 수` 뿐.
- **버전 실측(2026-12-26 확인 · context7 최신 문서로 다시 확인)**: `paddleocr` PyPI 최신 **3.8.0**(2026-12-03 · Apache-2.0 · Python ≥3.9 · Windows/Linux/macOS · CPU/GPU). 설치 예: `python -m pip install paddlepaddle==3.2.0 -i https://www.paddlepaddle.org.cn/packages/stable/cpu/` → `python -m pip install paddleocr` (공식 설치 문서 예 — 정확한 명령·버전은 context7 최신 문서로 확인). GPU 가 있으면 GPU 로 돌려도 되고 보고서에 CPU/GPU 를 적는다 — 기본 판정은 **CPU 기준**.
- **한국어 모델 주의**: 3.7+ 기본 PP-OCRv6 는 중국어·영어·일본어·라틴 46종(50언어)이라 **한국어 미포함**. 한국어는 PP-OCRv5 다국어 **`korean_PP-OCRv5_mobile_rec`**(공식 문서 평균 88.0% · 14MB · 한국어·영어·숫자) → `PaddleOCR(lang='korean')`(필요 시 `ocr_version='PP-OCRv5'`)로 지정. (`lang` 파라미터·결과 키 이름 예: `rec_texts`·`rec_scores`·`rec_polys` — **context7 최신 문서로 확인**.)
- **네트워크**: 모델 가중치·패키지 내려받기만. 표본 사진은 어디에도 업로드하지 않는다. B(제미나이 비전) 비교는 **이미 있는 사이트 경로** `/api/area-ocr` 로 같은 표본을 1회 호출해 응답 `ms`·행 결과를 비교하는 것만(새 서비스 가입 0 · 함수·열쇠 수정 0).

### 3-2. 표본 1~3장

- **`sample1` — 지번·면적표 사진**: 054 시험 사진(지적도 지번표) 1장 — 머리·`NO`·지번·지목·면적 숫자가 있는 실사진.
- **`sample2` — 등기부/토지대장 캡처 1장** (이름·주민번호 가림).
- **`sample3` — 계약서 또는 카톡 매물 원문 캡처 1장** (금액·면적 숫자가 들어 있는 것).
- 3장이 없으면 **1~2장이라도**(0장이면 `보류`로 적고 사유). 코드 PC 의 기존 검수 사진·대표님이 건넨 사진을 쓴다. **저장소·채팅·보고서에 원본 첨부 0.**
- **정답표**는 사람이 사진을 보고 손으로 적는다 — 로컬 `정답표.csv`(`sample,field,gt_value`), 보고서엔 집계만.

### 3-3. 세 경로 같은 표본으로 비교

| 경로 | 실행 위치 | 지금 쓰는 곳 | 비용 | 비고 |
|---|---|---|---|---|
| **A. PaddleOCR(korean)** | 코드 PC 로컬 CPU | **신규 (없음)** | 0원(로컬) | `paddleocr 3.8.0` · `lang='korean'` |
| **B. 제미나이 비전** | 클라우드 `POST https://oneclick-4ex.pages.dev/api/area-ocr` | `/area/` 사진 1방 인식(`bVisionRun` 1448~1478) · `/kakao/` 사진(PDF) 지번(`shared/vision-ocr.js`) · 059 | 무료 한도(하루 기기 10 · IP 20) | 응답 `{ok,model,ms,rows:[{no,ri,jibun,jm,jmok,areaM2,owner,unread}]}` · 사진 저장·로그 0 |
| **C. 기기 tesseract.js 5.1.1 kor** | 브라우저(PC 크롬) | `/area/` 폴백(`bOcrWorker` 1529~1550) · `localocr.js` | 0원 | CDN 1516~1517 · 글자만(표 구조 없음) |

- 같은 표본 그대로, Paddle 은 **3회 돌려 중앙값**. B 는 하루 한도 주의 — 표본 3장을 `images` 배열 1회 호출로 묶을 수 있으면 묶는다(최대 5장). C 는 `/area/` 에서 같은 사진을 폴백 경로(또는 콘솔 `bOcrRun`)로 읽힌 텍스트 + `performance.now()` 초(못 재면 "측정 못 함" 정직).

### 3-4. 재는 값 · 비교표 (보고서에 이 표를 숫자로 채운다)

| 항목 | 정의 |
|---|---|
| 한글 필드 정확도 | 표본의 주요 한글 칸(지목·주소·명칭 등) 정답 대비 정확히 맞은 칸 / 전체 칸 — **%** |
| 숫자 필드 정확도 | 지번 번지(`106-5`·`산106`)·면적(㎡)·금액(원) 등 숫자 칸 정확히 맞은 칸 / 전체 칸 — **%** |
| 글자 정확도(가능하면) | 요약 줄 1개 CER `1 − (편집거리 ÷ 정답 글자 수)` — 어렵면 필드 정확도만 |
| 속도 | Paddle: 모델 로드(콜드 초) · 장당 추론(웜 초) 3회 중앙값 · 총 소요 · B: 응답 `ms` · C: 장당 초(가능하면) |
| 메모리·사양 | Paddle: 피크 RSS MB(`psutil`·작업 관리자) / PC 사양(CPU·RAM·GPU 유무) · 설치 용량(venv+모델 MB) |
| 설치·다운로드 | pip 설치 시간 · 모델 다운로드 MB(대략) — 1회성 |
| 정직성 | B·C 가 틀린 칸 예시 1~2개(익명: "지번 1칸 오독 — 106-5 → 106-6") |

**경로별 비교표 (양식 — 숫자로 채운다)**

| 경로 | 한글 필드 | 숫자 필드 | 장당(웜) | 콜드 시작 | 피크 RSS | 설치+모델 | 비용 |
|---|---|---|---|---|---|---|---|
| A. PaddleOCR 3.8.0 korean (PP-OCRv5 mobile rec) | __% (__/__) | __% (__/__) | __초 | __초 | __MB | __MB | 0원 |
| B. 제미나이 비전 /api/area-ocr | __% (__/__) | __% (__/__) | __ms(응답 ms) | — | — | — | 무료 한도(기기 10 · IP 20/일) |
| C. tesseract.js 5.1.1 kor | __% (__/__) | __% (__/__) | __초 | — | 브라우저 | — | 0원 |

**표본별 표 (양식 — 익명)**

| 표본 | 내용(익명) | 칸 수 | A 정확 | B 정확 | C 정확 | 비고(오독 예) |
|---|---|---|---|---|---|---|
| sample1 | 지번·면적표 사진 | __ | __/__ | __/__ | __/__ | |
| sample2 | 등기부/토지대장 캡처 | __ | __/__ | __/__ | __/__ | |
| sample3 | 계약서/문자 캡처 | __ | __/__ | __/__ | __/__ | |

### 3-5. go/no-go 판정 규칙 (이 기준으로 한 줄 결론)

- **GO 후보** = ① 필드 정확도(한글+숫자 합산)가 **B(제미나이 비전) 대비 −2%p 이내이거나 더 높음** ② 장당 웜 추론 **≤ 10초**(CPU) ③ 피크 RSS **≤ 2GB** ④ 설치+모델 **≤ 2GB** — 넷 다 만족.
- **NO-GO** = 위 중 하나라도 크게 어긋남(특히 B 대비 **−5%p 이상** 낮거나 피크 RSS **4GB 초과**). **애매하면 "보류"** 로 적고 어떤 숫자가 부족한지.
- 판정과 함께 **"서버가 필요하다"는 사실**을 한 줄: 지금 사이트는 GitHub Pages(정적) + Cloudflare Pages Functions 뿐이라 PaddleOCR(Python)을 쓰려면 별도 상시 서버(코드 PC 상시 가동 or VPS 월 비용 or 클라우드)가 필요 — **이번 지시서는 서버를 열지 않는다.** 대표님 결정 사항으로 보고서에 분리.
- 결론 형식 예(숫자는 실제 측정값으로; 아래는 형식 예시): `PaddleOCR(korean) 3.8.0 — 정확도 A 94% vs B 97% vs C 71% · 장당 2.4초 · 피크 820MB → NO-GO(정확도 −3%p, 비용 이점만).`

### 3-6. 산출물

- 결과 보고서(§7 이름) 안에 **`## PaddleOCR 로컬 정확도 비교 시험`** 절 하나: ① PC 사양·버전(`paddleocr`·`paddlepaddle`·Python·모델명) ② 표본 3줄(익명 설명: 지번표 사진 / 등기부 캡처 / 계약서 캡처 · 해상도·크기) ③ 경로 A/B/C 비교표(위 양식) ④ go/no-go 한 줄 + 근거 ⑤ 서버 필요성 한 줄 ⑥ 못 한 것.
- `ops/brief/2026-12-26.md` 맨 아래 한 줄: `- 090 Turf.js 측지면적·겹침·둘레 (/area/) + PaddleOCR 로컬 정확도 시험 — GO/NO-GO(숫자) …`
- 표본·스크립트·가상환경·출력 이미지는 **저장소에 0**(로컬에만).

---

## 4. 054 회귀 금지 (깨뜨리지 않는다)

- **사진 1방 인식**: `bVisionRun` 1448~1478 → `/api/area-ocr`(최대 5장·4MB·12MB) · 실패 시 tesseract.js 5.1.1 kor 폴백(1514~1608) · 미리보기 표(`#ocrBox`)·`[일괄 담기 (N)]`.
- **카톡 원문 그대로 파싱**: `bParse` 1357 → `KTS_JIBUN.parse` (`shared/jibun-bulk.js`, `BULK_MAX=60`) · 정산리 8필지 · 일반 명사(`공시지가`·`지적도` 등) 회귀 0.
- **그룹 칩**: `gChips` 402 · `gToggle` 409 · `paintGroups` 415~422 · `#gchips` 295 · 클릭 2057 · `__KTS_GROUPCHIPS`.
- **A4 다중 페이지**: `sheetLayout` 1655~1670 · `limN=26` · 33필지 2장 · `openSheet` → `#pvInfo` `210×297mm · A4 N장` · `saveSheetPng`·`saveSheetPdf`·`printSheet` · `__KTS_SHEETPAGES`·`__KTS_PV`.
- **URL 공유**: `shareState` 2136~2149(`{v:1,b,p,o,g,gl,m}` — 소유자 이름·메모·좌표·공시지가 없음) · `shareEnc` 2153~2156 · `shareOpen` 2192~2231 · `SHARE.max=2000` · `__KTS_SHARELINK`·`__KTS_DECODE`.
- **합계·표시**: `sumOf` 1033~1044 기존 키·`paintSum` 4행·`공부/도면` 태그·`pyeong` · `__KTS_AREA` 기존 키.
- **지도·라벨**: `paint` 788~939 · `printMapCanvas` 945 · `unionEdge` 730 · `placeLabels` 768 · `centroid` 965 · `hitTest` 1188 · `inRings` 1198 — Turf 는 그리기·라벨에 손대지 않는다.
- **1호 세트 연동**: `areaPushSet1` 1113~1142(1쪽 그림 유지) · `KtsParcel.bind` 2236.
- `shared/jibun-bulk.js`·`shared/vision-ocr.js`·`functions/api/area-ocr.js`·`/api/quota`·다른 화면 전부 — 수정 0.
- **PaddleOCR 관련 저장소 파일 0.**

---

## 5. 검수 시나리오 (필수 — 직접 실물로)

| # | 시나리오 | 합격 기준 |
|---|---|---|
| 1 | **정산리 8필지** — `https://autooneclick.com/area/` → 「목록·사진 일괄담기」 → 기준 주소 비움 → 054 원문 그대로(제목 강원도 원주시 부론면 / 정산리 / 산106 / 산106-5 / 산106-6 / 산106-2 / 100 임야 / 101 전 / 94 전 / 98 답 / 약27,850평 / 공시 / 약1억6천9백 / 입니다.) → `[일괄 담기 (8)]` | 합계 **92,066㎡ (27,850평)** · 공시지가 총액 **173,155,430원** 그대로(공부 우선 규칙) · `__KTS_AREA()` 기존 키 값 그대로 · `__KTS_TURF_CHECK()` → 정산리 첫 필지 `{legacy,turf,official,diffPct}` + 고정 사각형 **약 9,818㎡ ± 1%** · 콘솔 오류 0 |
| 2 | **33필지 A4 2장** — 054 시험 33필지 표본(또는 구례리 33필지) 담기 | `__KTS_SHEETPAGES()` 2장 이상 유지 · `__KTS_SHEET()` 성공 · 겹침 없음 → 조서 새 줄 0(그림 비교) · `openSheet` → `210×297mm · A4 N장` → PNG·PDF·인쇄 동작 |
| 3 | **겹침 시험** — `__KTS_OVERLAP_TEST()` (인위 겹침 1쌍) → 원복 | `pairs.length=1 · dupArea>0` · 경고 줄 1개(그때만) · 원복 후 경고 0 · 2필지 정상 시 `__KTS_OVERLAP()` `pairs:[] · sumInD ≈ unionArea`(차 ≤ 0.5㎡) · 합계 숫자 불변 |
| 4 | **054 회귀 5종** — 웹에서 직접 | ① 사진 1장 → `__KTS_OCRSTATE()` preview ② 그룹 칩 `__KTS_GROUPCHIPS()` ③ 링크 복사 → 새 창 `__KTS_AREA()` 일치 ④ 모바일 390×844 가로 넘침 0(`scrollWidth ≤ innerWidth`) ⑤ 콘솔 오류 0 |
| 5 | **Turf 로드 차단** — 개발자도구 network block 또는 파일명 오타 | 면적이 `ringAreaAbs` 로 정상 표시 · 빈 화면 0 · 콘솔 오류 0(경고 1줄 허용) |
| 6 | **PaddleOCR POC** | 보고서에 §3-6 산출물 6항목 · `git diff --name-only` 에 paddle·sample·venv 파일 **0** · 표본 개인정보 0 |

- 하나라도 실패면 `부분`으로 적고 원인·재현·남은 일을 적는다.

---

## 6. 완료 검증 기준 (합격 체크리스트)

| # | 확인 | 합격 기준 |
|---|---|---|
| 1 | Turf 버전·라이선스 | `@turf/*@7.5.1` 고정 · MIT 원문(`Copyright (c) 2019 Morgan Herlocker`)+버전 주석(번들 머리) · `area/TURF-LICENSE.txt` · 전체 `@turf/turf` 번들 0 · CDN `@latest` 0 |
| 2 | 번들 크기·지연 로드 | core ≤ 50KB min(gzip ≤ 20KB) · lazy ≤ 200KB min(gzip ≤ 80KB) · lazy 는 선택 2필지 이상일 때만 요청(네트워크 기록) · 첫 로드에 lazy 0건 |
| 3 | 측지면적 | `featToItem` `item.area` = Turf `area()` · 원본 GeoJSON(`item.geom`, 구멍·MultiPolygon·`closeRing`) 보존 · `ringAreaAbs` 폴백 |
| 4 | 공부 우선 규칙 | `sumOf` `official \|\| area` 그대로 · 정산리 8필지 **92,066㎡ · 27,850평 · 173,155,430원** 불변 · `inA/inD/inS` 의미 불변 |
| 5 | 검산 | 정산리 8필지 legacy vs turf 쌍 표(차이 % 전부) · 고정 사각형 **약 9,818㎡ ± 1%** |
| 6 | 겹침·합집합 | 0.01㎡ 미만 ≠ 겹침 · 경계 접촉 이웃 필지 오탐 0 · 겹침 없으면 새 문구 0 · 있을 때만 경고 줄(쌍·겹친 면적·합집합) · 합계 숫자 불변 |
| 7 | 둘레 | 바깥 링만 · `1,234m` 표기(§2-4 ① 최소) · A4 열 8개(+그룹) 그대로 |
| 8 | 맹지 자리 | `contactRoad` 함수 자리만(화면 호출 0) — `__KTS_ROAD_HELPER()` 함수 존재 · 없어도 통과 |
| 9 | 054 회귀 | 시나리오 4 의 5종 전부 통과 · 지도·라벨·`areaPushSet1`·KtsParcel 동작 · `__KTS_AREA` 기존 키 값 불변 |
| 10 | 폴백 | Turf 차단 시 면적 정상 · 콘솔 오류 0 |
| 11 | PaddleOCR POC | 저장소·라이브 변경 0 · 표본·개인정보 0 · 비교표(한글·숫자 정확도·속도·RAM·설치·비용·go/no-go) 숫자 |
| 12 | 파일 범위 | `git diff --name-only` 에 `area/index.html`·`area/turf-*.min.js`·`area/TURF-LICENSE.txt`·결과 보고서·`ops/status.json`·`ops/brief/2026-12-26.md`·`지시서큐/README.md`·지시서 이동 외 0 (`kakao/`·`functions/`·`shared/`·`listing2/`·`theform/`·`tour/3d/`·`gongbu/`·`slope/`·`diag/` 0) |
| 13 | 390·1280 | 가로 넘침 0(`scrollWidth ≤ innerWidth`) · 콘솔 오류 0 · 새 화면·새 색 0 |

- 하나라도 실패면 `부분`으로 적고 원인·재현·남은 일을 적는다.
- 보고서에 숫자로: 번들 4값(바이트·gzip) · 정산리 legacy/turf 검산표 · 고정 사각형 값 · 겹침 시험 결과 · 054 합계 불변 3숫자 · PaddleOCR 비교표 · `git diff --name-only`.

---

## 7. 완료 처리 · 보고

- 결과 보고서 `CLAUDE_RESULT_20261226_TurfJS_면적계산강화_PaddleOCR_정확도검증.md` — ① 어느 파일·어느 함수를 바꿨나(줄) ② 번들 크기·MIT ③ 정산리 legacy/turf 검산표 ④ 둘레·겹침 시험 ⑤ 054 회귀 5종 결과 ⑥ **PaddleOCR POC 표 + go/no-go** ⑦ 검증표 13줄 결과 ⑧ `git diff --name-only` ⑨ 대표님 결정 필요한 것.
- 이 지시서 → `지시서큐/완료/` 이동 · `지시서큐/README.md` 대기에서 090 제거·완료 줄 갱신.
- `ops/status.json` 트랙 추가 + `ops/brief/2026-12-26.md` 한 줄.
- 커밋은 나눠도 된다(순서: Turf 구현 → 검수 → 결과 보고서). 커밋 메시지 예: `090 Turf.js 측지면적·겹침 검사·둘레 (/area/) + PaddleOCR 로컬 정확도 시험`.
- 마지막에 `git status` · `git diff --stat`.

---

## 8. 하지 말 것 · 대표님 결정 필요

- **하지 말 것**:
  - `@turf/turf` 전체 번들 · `@latest` · CDN 만으로 로드 · 버전·MIT 표기 없는 번들.
  - Turf 값을 공부면적(`official`)과 섞기 · `sumOf` 공부 우선 규칙 바꾸기 · 합계 숫자 바꾸기 · 054 조서 열·글꼴·그림 바꾸기.
  - 겹침이 없는데 경고·새 문구 띄우기 · 경계 접촉을 겹침으로 세기.
  - **PaddleOCR 을 저장소·라이브에 넣기 · 서버/클라우드/계정/결제 만들기 · 표본·가중치·venv 커밋**.
  - `kakao/index.html`(다른 작업이 지금 수정 중) · `listing2/v2/` · `theform/` · `tour/3d/` · `functions/` · `shared/` · `gongbu/`·`slope/`·`diag/`·`catalog.json`·루트 `index.html` 수정.
  - 새 버튼·새 화면·새 색(딥네이비·오렌지 토큰만) · 원가·내부 메모 노출.
- **대표님 결정이 필요한 것(발견 시 보고서에 적고 임의로 만들지 않는다)**:
  1. **PaddleOCR go 결과일 때 'OCR 전용 서버'를 열지** — 코드 PC 상시 가동 vs VPS vs 클라우드, 월 비용·계정·가입 전부 대표님 몫(이 지시서는 서버 0).
  2. **겹침이 실제 데이터에서 나오면** 어떻게 처리할지 — 합계에서 뺄지 안내만 할지(이번은 '안내만', 합계 숫자 불변).
  3. **둘레를 A4 조서에 넣을지** — 이번은 화면 목록만, 조서 열 8개 고정.
  4. **맹지 도우미 화면 연결 시점** — `/kakao/` 23칸 `맹지` 와 규칙 통일 후 별도 지시서.
  5. **`/slope/`·`/gongbu/` 도 면적 계산을 Turf 로 바꿀지** — 이번은 `/area/` 만.
