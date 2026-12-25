# 결과 보고서 — 지시서 032 `/tour/` 1장컷 ±45° · '외관' 배지 제거 · 각도 직접 설정 · 미리보기 나가는 길 · 2026-12-18

> 실행: PC 클로드 코드 · 지시서 `지시서큐/완료/032_지시서_20261218_투어_1장컷45도_외관제거.md`
> 1차: Playwright 라이브(autooneclick.com · oneclick-4ex.pages.dev) 390×844 · 1440×900 · 2차: 제미나이 비전 통합 1회 **합격**

## 검수표 (14개)

| # | 검수 | 결과 | 근거 값 |
|---|---|---|---|
| 1 | 콘솔 | [통과] | `/tour/`·`/tour/view.html?id=…`(새 링크·BN-2055·BN-2051·SAMPLE-360) 에러 0 |
| 2 | 1장컷 사진 수 | [통과] | `#pv img.pic` = **1** (3층·거울 복제 0, `mirrorExt` 함수 삭제) |
| 3 | 기본 각도 | [통과] | 새로 열면 배지 `각도 ±45°` · 힌트 `±45°` · 안내 `일반 1장 — 좌우 ±45° 회전` · 입력칸 45 |
| 4 | 각도 UI | [통과] | ±60 → 배지·힌트·`#pvMsg` 즉시 ±60 / 직접 25 → ±25 · 공유 POST `limit:60` → 서버 저장 `limit:60` · `saveLocal` rec `limit:60` · 파일 저장본 `"limit":60`·`±60°` |
| 5 | 좌우 끝 | [통과] | `_pushYaw(99)` → `yaw 45.0`(고무줄 후 복귀) · 그때 빈 곳 left −153 / right −4.4px(음수 = 사진이 화면보다 큼). ±60 손님 화면 right −9.2px |
| 6 | 위아래 | [통과] | 모든 yaw 에서 `pitch 0.0` · top/bottom ≤ 0 (390: −41/−41, BN-2055: 0/0, 1440: −199/−199) |
| 7 | 360° 아님 | [통과] | 거울 복제 코드 삭제, ±LIM 에서 멈춤(`yaw` 최대 = LIM) |
| 8 | '외관' | [통과] | 첫 사진 이름칸 빈 값(placeholder 만) · 미리보기·새 공유 링크(`names:[""]`)·파일 저장본 배지 0 · **기존 BN-2055 링크도 `.lbl` 없음** |
| 9 | 미리보기 닫기 | [통과] | `[✕ 미리보기 닫기]`·`[↑ 편집으로 돌아가기]` 각 44px, 닫힘 → 다시 [미리보기] 시 같은 사진·각도 |
| 10 | 전체화면 | [통과] | 우상단 `[✕ 닫기]` 88×44px · 위 8px·오른쪽 8px · 각도 배지와 안 겹침 · 누르면 복구 · ESC 도 복구(브라우저 전체화면까지 해제) |
| 11 | 손님 뒤로 | [통과] | 44px · 같은 사이트에서 온 경우 뒤로(`/tour/` → view → 뒤로 = `/tour/`) · 공유 링크(`/tour/s/…` 넘김, 이력 없음)로 열면 사이트 홈 `https://autooneclick.com/` |
| 12 | 기존 모드 | [통과] | BN-2051 multi 4장 `1/4 · 외관` → › → `2/4 · 입구` · SAMPLE-360 캔버스 1·`startLon 180` · 파노라마(3600×900 합성) `type=pano`·끝 `p=1`·각도칸 숨김 |
| 13 | 캐시 | [통과] | `index.html`·`view.html`·파일 저장본 `assets()` 모두 `?v=20261218b` (실제 요청 `/shared/tour.js?v=20261218b`) |
| 14 | 실물 | [통과] | 아래 캡처 · 라이브 URL |

**검수 14/14**

## 바꾼 파일

- `shared/tour.js` — `viewSingle()` 교체(사진 1장·cover·좌우만·`room=(w−bw)/2`·`clamp(limit||45,20,60)`·rotateY 약하게), `mirrorExt` 삭제, 1장/파노라마/360/대체화면은 이름이 비면 배지 없음, multi 는 이름 없으면 번호만, `fullToggle()` 우상단 `[✕ 닫기]`, ESC 시 브라우저 전체화면도 해제
- `shared/tour.css` — `.l25` → `.one`, `.tclose`, 전체화면에서 각도 배지 아래로
- `tour/index.html` — `#limRow`(±30/45/60·직접 20~60, 5° 단위), `LIMIT` 상태(build·공유·saveLocal·복원·파일 저장본 안내), 새 사진 이름 빈 값 + placeholder, `'공간'` 대체 제거, `#bPvX`·`#bPvBack`, 파일 저장본 `← KTS 원클릭으로`, `?v=20261218b`
- `tour/view.html` — 안내문 `noteOf(t)`(실제 각도), `[← 뒤로]` href `/` + 같은 사이트에서 왔을 때만 뒤로, `?v=20261218b`
- `functions/api/tour.js` — multi 만 `'공간 N'` 대체, 각도 범위 20~60(화면과 같게). 저장된 기존 데이터는 손대지 않음

## 커밋
`12157e3` 본 수정 · `0cc4fe7` 손님 뒤로(공유 링크 넘김에서 되돌아가 갇히는 것 방지) · `d788304` 2차 fix 반영

## 지시서와 다르게 한 것
- **rotateY 부호**: 지시서 식 `rotateY(+yaw×0.08)`는 끝에 닿는 쪽 가장자리가 멀어져 원근으로 4px 안쪽으로 들어옴(빈 곳). 부호를 반대로 해 끝 쪽이 가까워지게 하고, 이동량을 97%로 둬 ±LIM 에서 빈 곳 0 을 지킴.
- **손님 [← 뒤로]**: 지시서 식(`history.length>1`이면 뒤로)은 `/tour/s/…` 넘김으로 연 링크에서 `history.length=2` 라 바깥(빈 탭)으로 나가 버림 → **같은 사이트에서 온 경우만** 뒤로, 나머지는 홈.
- `listing/`·`drone/` 은 5개 파일 범위 밖이라 `tour.js?v=20261218a` 그대로 — 그 화면에서 1장컷을 띄우면 최대 캐시 기간 동안 이전 판이 보일 수 있음(다음 회차에 판 번호만 올리면 됨).

## 문서 확인 근거
- CSS `perspective()`·`rotateY()`·`translate`/`scale`, PointerEvent 드래그, `<input type="number" inputmode>`, Fullscreen API(`requestFullscreen`/`exitFullscreen`/`fullscreenElement`) — 모두 `shared/tour.js` 에서 이미 쓰는 문법 그대로라 지시서 조항대로 새 확인 생략. Three.js·브이월드·외부 지도는 건드리지 않음.

## 2차 제미나이 (통합 1회 · gemini-3-flash-preview)
- 판정 **합격** · 결함 0
- fixes 3:
  1. 각도 직접 입력 칸과 ° 단위가 떨어져 보임 → **반영**(입력칸에 ° 붙임, `d788304`, 1차 재확인)
  2. 「자동 판정」 줄글 가독성 → 기존 문구(핵심어 굵게 이미 적용), 032 범위 밖 — 변경 없음
  3. 손님 화면 「보는 방법」 접기 버튼 인지성 → 기존 UI, 032 범위 밖 — 변경 없음

## 라이브 URL
- https://autooneclick.com/tour/
- https://autooneclick.com/tour/view.html?id=BN-2055 (기존 '외관' 링크 — 배지 없음)
- https://autooneclick.com/tour/view.html?id=TZtuK5YvLm (검수용으로 만든 ±60° 공유 링크)

## 캡처 (PC `output/goal_032/live/` — 저장소 제외)
폰 390: `3_limit_ui_60.png`·`3b_limit_ui_45_fix.png`(각도 UI) · `2_customer_pm60.png`(±LIM 끝) · `1_customer_BN2055.png`(기본·배지 없음) · `4_fullscreen_close.png` / PC 1440: `pc1440_customer.png`·`pc1440_editor.png` / 2차: `montage.jpg`·`vq_out.json` / 파일 저장본 `saved.html`

## 남은 것
- 실기기(대표님 폰·카톡 인앱)에서 손가락 밀기 느낌과 [← 뒤로] 한 번 확인.
