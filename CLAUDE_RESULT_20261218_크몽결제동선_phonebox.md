# 결과 보고서 — 지시서큐 036 · 크몽 바로 결제 동선(551) + 공기계 `phonebox/` 채널(552)

- 날짜: 2026-12-18 · 실행: PC 클로드 코드
- 커밋: `4d6dfb7`(551 서비스 파일) · `eff29f0`(552 phonebox 3파일만) · `1d48a07`(2차 지적 반영 — 블록 여백)
- **새 외부 API 0 · context7 확인 대상 없음** (정적 링크·문구·폴더만. `/api/quota`·차감 로직은 손대지 않음)
- 판정: **1차 16/16 통과 · 2차(제미나이 1회) 불합격 → 지적 2건은 일시 알림·기존 「?」 버튼 겹침(새 블록 아님) → 1차 재확인 겹침 0 · 고칠 점 1건 반영**

## ① 바꾼 파일·자리

| 파일 | 자리(줄) | 한 일 |
|---|---|---|
| `shared/kmong-cta.js` (새 파일) | 전체 | `KTS_KMONG.show(kind, el, opt)` — 문구 3종 그대로 + 크몽 버튼(새 창 `noopener`), 중복 가드, `@media print` 숨김, 딥네이비·오렌지 토큰만 |
| `slope/index.html` | 611 `#kmCtaPv` · 1862 `paintQuota()` 토글 · 664 `#ulMsg` · 670 `#buy` · 671 note · 752 `#kmCta` · 4722~4723 | 한도 소진(`S.preview`)일 때 CTA · 결과 전체뷰 하단 CTA + `한방팩도 한 번에 보기 →` · `#buy` → 크몽 · **4275줄 sms 덮어쓰기 삭제** · 이탈 문장 삭제(둘째 줄 유지) |
| `diag/index.html` | 395 `#kmCta` · 한방발급 클릭 처리(2593~) · 2646~2647 | `#kNote` 아래 CTA(pack) · `#hbPay` 안내 아래 크몽 버튼 한 줄 |
| `kakao/index.html` | 374 `#kmCta` · 한방발급 클릭 처리(2579~) · 2628~2629 | `#kNote` **바깥 별도 요소** · `#kToDiag` 그대로 |
| `contract/index.html` | 498 `#kmCta` · 4507~4508 | 인쇄·PNG 아래, 60초 문의 위 CTA(contract) · 인쇄물 숨김 |
| `sign/index.html` | 191 `#kmCtaLim` · 203 `#kmCta` · 230 `#ulBuy` · 233 이용권 카드 한 줄 · 248 `kmLim()` · 701 `more` · 706~707 | CTA + `계약서+확인설명서 한방으로 →`(`/contract/?from=sign`) · 1쪽 한도 4곳(269·469·485·667 토스트)에서 CTA 노출 · 203줄 이탈 문장 삭제 · `#ulBuy` sms → 크몽(코드 입력 경로 유지) |
| `catalog.json` · `products.js` | slope notes · photojibeon·buyermatch notes · price2 11곳 | 새 문구로(아래 ④) · JSON 유효 · catalog 52개 |
| `detail.html` | 379 | `크몽에서 바로 결제할 수 있습니다. 카드영수증·현금영수증은 크몽에서 발급됩니다.` |
| `pay.js` | 227 | ① 카드 결제 칸에 `원클릭 올인원 · 크몽에서 바로 결제 →` 버튼 · 하단 안내 문구 정리 · **부가세 계산·입금액 그대로** |
| `ux.js` · `slots.js` · `helper.js` | 127 · 217 · 190 | 같은 계열 문구만(동작 0) · ux.js 안 `pay.js?v=` 동기화 |
| 캐시 `?v=` | 53개 HTML | `ux.js`·`pay.js`·`slots.js`·`helper.js`·`kmong-cta.js` → **`20261218f` 하나로** (`longtail.html`은 대상 아님 — 그대로) |

## ② 1차 검수 16개 (Playwright 라이브 · autooneclick.com · 캐시 끔)

| # | 항목 | 결과 |
|---|---|---|
| 1 | 이탈 문구 0 | [통과] 다섯 페이지 HTML·catalog·products에서 `결제는 이 사이트에서 받지 않습니다` 0건 · 다섯 페이지 `sms:` 링크 0 |
| 2 | slope 결과 하단 | [통과] 문구 1 그대로 + 크몽 버튼(`_blank`) · 버튼 46px · 보조 링크 |
| 3 | slope 한도 소진 | [통과] 실제 3건 차감(free 0→1→2→3) 뒤 4건째 `preview:true` → `#pv` + CTA 노출 · 그 전엔 숨김 · 겹침 0 |
| 4 | slope 이용 요금 | [통과] `#buy` → `https://kmong.com/gig/886727` 새 창 · 4275줄 덮어쓰기 없음 · `#ulCode`/`#ulGo` 그대로 |
| 5 | diag 결과 하단 | [통과] 장안동 310-4 진단 → `#kNote` 바로 다음 `#kmCta` · `#kCta` 그대로 |
| 6 | kakao 결과 하단 | [통과] `#kNote` 갱신 뒤에도 바깥 요소로 남음(`inNote:false`) · `#kToDiag` `?from=kakao_diag` 그대로 |
| 7 | 한방발급 | [통과] diag·kakao 필지 담기 → 유료 칸 체크 → `#hbPay` 클릭 → 안내 아래 크몽 버튼 · 클릭 순간 네트워크 요청 0 · 결제창 0 |
| 8 | contract 결과 하단 | [통과] `#outInfo` 다음 · 60초 문의 위 · PNG 저장 5장 정상 · `print` 매체에서 `.kmcta` display:none |
| 9 | sign 결과 하단 | [통과] 문구 3 + 크몽 버튼 + `/contract/?from=sign` · 203·699줄 교체 |
| 10 | sign 한도 | [통과] 2쪽 PDF → `kmCtaLim` 노출 · 사인 후 날인본 저장(`KTS더싸인_날인본.jpg`) 정상 |
| 11 | 부가세·금지어 | [통과] `.kmcta` 안 `부가세`·`VAT`·`미확인`·`PNU` 0회 · 다섯 페이지 첫 화면 부가세 0회 (한방발급 합산 미리보기의 기존 `부가세 별도 · 예정` 배지는 그대로) |
| 12 | 문구 3종 글자 일치 | [통과] 화면 텍스트를 승인 문장과 문자열 그대로 비교 일치 |
| 13 | 390 / 1280 | [통과] 10화면 가로 스크롤 0 · 콘솔 에러 0 (아래 비고) |
| 14 | 회귀 | [통과] slope 차감·서버 quota 그대로 · kakao→diag · contract PNG · sign 저장 |
| 15 | catalog·products | [통과] `JSON.parse` 통과 · catalog **52개** · `detail.html?k=slope` 새 문구 표시 · products.js 배열은 원래도 45개(변경 전후 동일) |
| 16 | phonebox | [통과] 3파일 존재 · `eff29f0`에 `phonebox/` 3개 외 경로 0 · README 규칙 1~9 |

- 비고: contract 페이지에서 외부 방문수 카운터(`abacus.jasoncameron.dev`)가 500을 1번 냈습니다 — 외부 서버 문제, 이번 수정과 무관.
- 검수 중 slope 무료 횟수를 시험용 브라우저 기기로 소진했습니다(손님 데이터 아님, 자정에 다시 채워짐).

## ③ 2차 (제미나이 비전 · 회차 1회 · gemini-3-flash-preview)

- 판정: **불합격** — 결함 2건 모두 1번 캡처(경사도 한도 소진)의 **일시 토스트**와 기존 떠 있는 **「?」 도움말 버튼**이 문구에 겹쳐 보인다는 지적.
  - 2차 지적 → 1차 재확인: 토스트가 사라진 뒤 `#kmCtaPv` 블록과 위(`#pv`)·아래(`#dist`) 요소 겹침 0. 「?」 버튼은 `helper.js` 기존 고정 버튼(이번 범위 아님 — 그대로).
- 고칠 점 3건
  1. 문구 아래 여백·「?」 위치 → 블록 여백만 반영, 「?」 이동은 범위 밖(보류)
  2. 카드 안쪽 여백 16px → **반영**(`1d48a07`, 1차 재확인 padding 16px)
  3. 버튼 글자 14~15px·긴 문구 2줄 대응 → 이미 15px·`min-height`라 2줄이면 높아짐(sign 한도 버튼 2줄 확인)
- 재감수 없음(규칙 4-1-1).

## ④ 문구 3종·크몽 링크가 들어간 자리

- `slope` 문구: slope 결과 전체뷰 하단 · 한도 소진 `#kmCtaPv`
- `pack` 문구: diag·kakao 결과 하단 / 버튼만: diag·kakao 한방발급 안내 아래
- `contract` 문구: contract 결과 하단 · sign 결과 하단
- 크몽 링크만: slope `#buy` · sign `#ulBuy`·이용권 카드 한 줄·`[그 이상 쓰기]` 안 · sign 1쪽 한도 버튼 · pay.js 결제 시트 ① 칸
- 쇼룸 문구: slope notes `10건권 9,000원 · 크몽에서 바로 결제하면 이용권 코드가 바로 옵니다.` · photojibeon·buyermatch notes `무료로 먼저 써 보고, 더 쓸 때만 크몽에서 바로 결제하세요.` · price2 `설치·로그인 없이 바로`

## ⑤ phonebox (552)

- `phonebox/README.md` · `phonebox/INBOX/.gitkeep` · `phonebox/OUTBOX/.gitkeep` — 커밋 `eff29f0` (3파일만)
- 화면·catalog·sitemap 연결 0

## 캡처 (`output/goal_036/`)

`1_slope_limit_390` · `2_slope_result_390` · `3_diag_hanbang_390` · `3_kakao_hanbang_390` · `4_diag_result_390` · `4_kakao_result_390` · `5_contract_result_390` · `11_contract_result_1280` · `6_sign_limit_390` · `7_sign_result_390` · `8_pay_sheet_390`(계좌 부분 잘라냄) · `9_detail_slope_390` · `10_phonebox_readme` · `montage.jpg` · `vq_out.json`

## ⑥ 남은 것

- 크몽 상세페이지 리뉴얼·부가세 안내는 **대표님 몫**(이 지시서 범위 아님).
- `longtail.html`은 대상 아님 — 그대로.
- catalog·products의 다른 상품 노트 `이 사이트는 결제를 받지 않습니다`(법률서식·양식 등 9곳)는 지시서가 줄을 지정하지 않아 그대로 뒀습니다. 바꿀지 대표님 판단 필요.
- `slots.js` 703줄 `열쇠 구입 · 문자 신청`, `detail.html`의 구매·의뢰 `sms:` 버튼은 동작이라 그대로(문구 정리 범위 밖).
- 「?」 도움말 버튼이 좁은 화면에서 본문 끝 글자를 가리는 건(2차 지적) 기존 `helper.js` 문제 — 다음 회차 후보.
