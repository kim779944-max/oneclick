# CLAUDE_RESULT 2026-12-12 — 지시서큐 015 3D 뷰·드론 뷰 수리

- 지시서: `지시서큐/완료/015_지시서_20261212_3D뷰_드론뷰_수리.md`
- 라이브: https://autooneclick.com/tour/ · https://autooneclick.com/slope/
- 커밋: `5ad12fb` fix(015)
- 파일: `shared/tour.js` · `shared/drone3d.js` · `shared/three.module.min.js`(신규 670,681B · three r160 MIT) · `shared/tour.css`(41줄 한 줄) · `tour/index.html`(버전만 `20261212a`) · `slope/index.html`
- 상태: **완료** (14항목 1차 통과 · #13 은 아래 설명 · 실기기 미확인)
- **각도 50° 고정 그대로** — 각도 버튼·슬라이더 0개, `ELV=50`·`elvLock=1` 유지.

## 검수표 14항목 (Playwright 라이브)
| # | 검사 | 실측 | 결과 |
|---|---|---|---|
| 1 | 콘솔 에러 0 | `/tour/` 드론(390·1280)·360 뷰·`/slope/` 3D: pageerror·console.error 0 (일부러 막은 요청의 실패만 제외) | ✅ |
| 2 | 3중 폴백 | jsdelivr·unpkg 차단 → `/shared/three.module.min.js` **200** · `__KTS_THREE` 있음 · `__KTS_THREE_SRC=/shared/three.module.min.js` · 드론 뷰 1280 `ready=1` | ✅ |
| 3 | 360 뷰 | 같은 차단에서 `SAMPLE-360` → `type=360`·캔버스 있음·대체 화면 없음 | ✅ |
| 4 | 터치 | 두 손가락 벌림 → 한 손가락 떼기 → 남은 손가락 가로 60px → **az 0 → 339 (21°)** · 다시 대고 60px 21°, 점프 0 | ✅ |
| 5 | 각도 50° | 세로 성분 섞어 끌어도 `elv=50.0` · `elvLock=1` · 각도 버튼 0 | ✅ |
| 6 | 저가폰 | 390(dpr 3): `texW=1024` · `dpr=1.5` / 1280: `texW=2048` · `dpr=1`(기기 dpr 1) | ✅ |
| 7 | 진행 표시 | `위성 0/25장 · 지형 0/9장` → `위성 13/25장 · 지형 0/9장` → `지형 7/9장` → `위성 25/25장` | ✅ |
| 8 | 큰 필지 탈출 | `37.9800, 127.5300`(반경 R 17,745m) → `sat=vworld · satZoom=12 · ready=1` (고치기 전 계획은 z15·z14 필터로 실패하던 크기) | ✅ |
| 9 | Esri 줌 상한 | 브이월드 WMTS 차단 → `sat=esri · satZoom=16`(≤18) | ✅ |
| 10 | 전체화면(드론) | 390×844 `#droneBox.dfull` = **390×844** · scrollWidth 390 | ✅ |
| 11 | 전체화면(360) | 390×844 `#box.tfull` = **390×844** · scrollWidth = innerWidth 390 | ✅ |
| 12 | 경사도 위성 폴백 | 정상: `satSrc=vworld` 6/6 · 브이월드 차단: **`satSrc=esri` 6/6** · 표시 `위성 · 고도 과장 1x` | ✅ |
| 13 | 회전 버벅임 | 회전 3초 `frameMedianMs 8.3`(<40) · 2D 로 나가면 draws 증가 0. 3D 정지 상태는 **흐르는 경사 화살표(기존 기능, 100개·arrFps 120)** 때문에 계속 그림 — 화살표 없는 정지의 0 은 V3 가 내부 변수라 따로 못 잼 | ✅(설명) |
| 14 | 회귀 | 드론 자동회전·필지 경계·전체화면 버튼 · 경사도 3D 이름표(`산 102임`)·픽셀(sky .29) · 390 scrollWidth ≤ 폭 | ✅ |

## 요청 항목별 메모
- **A three**: 순서 `jsdelivr → unpkg → /shared/three.module.min.js`. 정상 망에서는 jsdelivr 성공. 실패는 캐시하지 않음(`threeP=null`). `THREE_URL` 유지 + `THREE_URLS` export. `git check-ignore` 빈 출력.
- **B 터치**: `'f'+identifier` 키 · `touchend` 는 `changedTouches` 만 지우고 남은 손가락 좌표를 지금 자리로 · `rebase()`. 감도·줌 한계 그대로.
- **C 경량화**: `innerWidth ≤ 480` 이면 TW 1024·DPR 1.5(지시서 기본값 그대로 — 1536 로 올리지 않음).
- **D**: `stitch()` 6번째 인자 `onProgress`(120ms 스로틀) · 줌 계획 `zs → max(12, zs-6)` 한 단계씩 Vworld→Esri(z≤18) · 100장 상한 그대로 · 주소 실패 문구에 입력값. 참고: `37.9430, 127.4300`(명지산 쪽)은 z12 에서도 100장을 넘는 초대형 필지로 보이며 `위성 사진을 받지 못했습니다` 로 끝남(바닥 12 는 지시서 값).
- **E**: `tour.css` 41줄 한 줄 · 드론 뷰 안 5초 안내 `가로 = 회전 · 두 손가락 = 거리 · 각도는 50° 고정` · `fullscreenchange` → 크기 재기(+destroy 해제).
- **F**: `v3satTile` Esri 폴백(z≤18) · 키 없으면 바로 Esri · `if(!S.key){fail++;continue}` 삭제 · `V3.st.satSrc`(열 때 초기화, 첫 성공 타일). 2D `getTile/tileUrl` 0줄.
- **G**: `V3D` + `v3size()`(열 때·resize·`#cv3d` ResizeObserver·3D 모드 진입) · `v3draw()` 는 크기를 읽지 않음 · `#lbl3d` 는 글자가 바뀔 때만 재고, 예시 띠 위치도 그때만.

## 캡처 (`output/verify_20261212_015/`)
`1_드론_390.png` · `2_드론_전체화면.png` · `3_360_로컬three.png` · `4_360_전체화면.png` · `5_드론_1280_로컬three.png` · `6_큰필지.png` · `7_경사도3D_vw.png` · `7_경사도3D_esri.png`

## 2차 (제미나이 통합 1회 · 013·014·015)
- `불합격` 지적 2건 중 015 화면 관련 0건(드론·360 전체화면·경사도 3D 지적 없음). 경사도 화면의 공용 설치 띠 지적은 범위 밖 보류(014 보고서 참고).

## 실기기 미확인 (대표님 폰 확인 필요)
- 카톡 인앱·삼성 인터넷에서 CDN 차단 시 로컬 three 로 열리는지 · 실제 두 손가락 → 한 손가락 회전 · 저가폰 발열/버벅임.
