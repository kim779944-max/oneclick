# CLAUDE_RESULT 2026-12-12 — 지시서큐 014 사진으로 지번 찾기 이식

- 지시서: `지시서큐/완료/014_지시서_20261212_사진지번찾기_이식.md`
- 라이브: https://autooneclick.com/photo-jibeon/ · https://autooneclick.com/#cat-photo · https://autooneclick.com/slope/
- 커밋: `3e4f85b` feat(014) · `762428a` fix(014) (경사도 5칸 360px 글자 잘림 · 번지에서 지목 떼기)
- 파일: `photo-jibeon/index.html`(신규) · `functions/api/jibun.js`(신규) · `index.html`(LOCAL·GROUPS·CHIPS·KSICO·gateFromHash) · `slope/index.html`(setnav 5번째 + CSS) · `sitemap.xml`
- 상태: **완료(1건 지시서와 다름)** — 12항목 중 11 통과 · #5(서버 단독 번지)는 브이월드가 Cloudflare 를 막아 **법정리까지**. 손님 화면은 2순위(브라우저 브이월드)로 **번지까지 자동**.

## 핵심 결과 — 키 없이 지번
- 페이지를 그냥 열면(예시 지점 가평 조종면 신하리) **`경기도 가평군 조종면 신하리 산 93` · `지번 확정` · 칩 `자동 · 브이월드`**. 키 한 번도 안 넣음.
- 지도 클릭으로 핀 이동 → `신하리 109-2` · `지번 확정`.
- 사슬: ① `/api/jibun`(서버) → 번지까지(full)면 채택 / 법정리까지면 ② 브라우저에서 브이월드 JSONP(기존 키 `DEFAULT_VW_KEY`, `domain=autooneclick.com`) → ③ Nominatim(서버가 준 법정리 있으면 그것) → ④ 좌표만.

## 지시서와 다른 점 (사실 그대로)
- **서버 `/api/jibun` 은 브이월드에서 502** 를 받습니다(011 지도 프록시 때와 같은 현상 — 브이월드가 Cloudflare 요청을 거절, https·http 재시도 모두). 그래서 서버는 OSM 으로 **법정리까지만** 돌려줍니다. 지시서 #5 `full:true` 는 **미충족**.
  - 대신 페이지가 서버 결과가 `full:false` 일 때도 2순위(브라우저 브이월드)를 바로 시도하도록 짰습니다 → 손님 화면은 **번지까지 자동**(위 실측).
  - 브이월드 서버 접속이 풀리면 코드 수정 없이 1순위 `자동 · 서버`로 바뀝니다.
- 원본에는 없던 것: 칩 `#viaChip`(자동 · 서버 / 자동 · 브이월드 / 법정리까지 / 좌표만 · 번지 직접 입력), 60초 좌표 캐시, `/shared/kts-parcel.js` 로 slope 에서 넘어온 좌표를 시작점으로(선택 항목).

## `/api/jibun` 실제 응답 원문
```
GET https://oneclick-4ex.pages.dev/api/jibun?lat=37.8319&lon=127.3668
200 {"ok":true,"text":"경기도 가평군 조종면 신하리","jibun":"","full":false,"via":"osm","vw":"upstream_502"}
GET …/api/jibun?lat=999&lon=1 → 400 {"ok":false,"code":"bad_point"}
```
응답에 키·좌표 없음(`vw` 는 브이월드 실패 코드만).

## 브이월드 역지오코딩 `result[0]` 실물 (브라우저 JSONP, 37.8319/127.3668)
```json
{"type":"parcel","text":"경기도 가평군 조종면 신하리 산 102",
 "structure":{"level0":"대한민국","level1":"경기도","level2":"가평군","level3":"","level4L":"조종면","level4LC":"4182034525","level4A":"","level4AC":"","level5":"산102임","detail":""}}
```
→ `level5` 에 지목(`임`)이 붙어 옵니다. 서버 `bunjiOf()` 는 `text` 꼬리를 1순위로, `level5` 는 지목을 떼서 씁니다(`산 102`).

## 검수표 12항목
| # | 검사 | 실측 | 결과 |
|---|---|---|---|
| 1 | 페이지 200 | `/photo-jibeon/` 200 · `<title>사진으로 지번 찾기 — KTS` | ✅ |
| 2 | 콘솔 에러 0 | 390×844 pageerror·console.error·requestfailed 0 | ✅ |
| 3 | 404 0 | `/shared/kts-parcel.js` 200 · leaflet css/js 200 · exifr 200 · `/api/jibun` 200 · 브이월드 200 | ✅ |
| 4 | 지번 자동 | 키 없이 `지번 확정` · `신하리 산 93` · 칩 `자동 · 브이월드` · 핀 이동 `109-2` | ✅ |
| 5 | `/api/jibun` 단독 | 200 `ok:true` 이지만 `full:false`(via osm, 브이월드 502) | ⚠️ 보류(브이월드가 Cloudflare 차단) |
| 6 | 실패 폴백 | `/api/jibun` 차단 → `자동 · 브이월드` 지번 확정 · +브이월드 차단 → `법정리까지` · +Nominatim 차단 → `좌표만 · 번지 직접 입력`, 경사도 버튼 URL `?q=37.831899,127.379325&…` 동작 | ✅ |
| 7 | EXIF | GPS 사진: `위치 37.83190, 127.36680`·`방향 동 90°` ok · 지도 `사진 찍은 자리 기준` · `산 105` 지번 확정 / GPS 없는 사진: `위치 없음`·`방향 없음` + 원본 안내 그대로 | ✅ |
| 8 | 390px | scrollWidth 375(스크롤바 제외 폭) · dial 118 · map 340 · 탭 2열 | ✅ |
| 9 | 360px | scrollWidth 345 · dial 118 · map 340 · 탭 155/155 | ✅ |
| 10 | slope 자동 수신 | `/slope/?q=경기도 가평군 조종면 신하리&jibun=산 12-3&lat=37.8319&lon=127.3668` → 주소창 값 유지 · 지오코딩 요청 0건 · `__ktsSearched=true` · `__KTS_ST().jibun` = `산 102임`(경사도가 그 자리 필지를 다시 읽은 값) | ✅ |
| 11 | 쇼룸 1탭 | `#cat-photo`·`#sec09` 모두 gate `photo` 열림 · 카드 본문 1클릭 → `/photo-jibeon/`(detail.html 없음) | ✅ |
| 12 | 404 문서 | `/photo-jibeon/index.html` 200 · `sitemap.xml` 에 `https://autooneclick.com/photo-jibeon/` 있음 | ✅ |

- 경사도 → 사진 지번 1탭: `setnav` 5번째 `사진 지번`(A안) → `/photo-jibeon/` 이동 확인. 390 scrollWidth 375 · 360 은 `→` 숨김으로 글자 잘림 0(고치기 전 첫 칸 66/63px 넘침).
- 쇼룸: `HOME_SETS`·`TILE_CAT`·products.js·slots.js 손대지 않음. `KSICO.photojibeon` SVG(남색 프레임+하늘색 테두리+오렌지 핀+노란 점).

## 캡처 (`output/verify_20261212_014/`)
`1_390_처음.png` · `2_390_지번결과.png` · `3_사진EXIF.png` · `4_360.png` · `5_slope_390_nav.png` · `6_쇼룸_사진으로읽기.png` · `7_쇼룸_재확인.png`

## 2차 (제미나이 통합 1회 · 013·014·015)
- `불합격` 지적 2건 중 014 관련:
  - ① "쇼룸 상단 카드 한글 깨짐" → 캡처가 스크롤 중간이라 맨 위 카드가 머리글 밑으로 잘린 것(글자 깨짐 아님). **1차 재확인**: `7_쇼룸_재확인.png` · 09 구역 글자 정상 · scrollWidth 375.
  - ② "경사도 하단 '바탕화면에 두기' 띠가 범례를 가림" → 전 상품 공용 설치 띠(`/shared/pwa-install.js`, × 로 닫힘). 014 범위 밖이라 **보류**.

## 보류
- #5 서버 단독 번지(브이월드 ↔ Cloudflare 차단). 브라우저 2순위로 손님 화면은 해결.
