# KTS 매물수집기 — 파서 소스 (462 · 2026-12-09)

`realty/KTS_매물수집기_v1.2_debug.apk`는 WebView + `assets/realty_parser.html`(38KB 옛 규칙) 구조입니다.
그 옛 규칙이 `융자 = 12억`을 매매가로 읽었습니다(화성 마도읍 송정리 건).

## 지금 상태
- 규칙 단일 원천: `shared/realty-rules.js` (웹 `/realty/`가 이미 이 파일을 씁니다)
- APK에 넣을 본: `apk/collector/realty_rules_inject.js` — `node tools/sync-rules.mjs`가 만듭니다(손으로 복사 금지)
- 회귀 시험: `node tools/realty-regress.mjs` — A 화성 · B 455 회귀 10건(diff 0) · C 세아빌딩 · D 비매물 6건 · 보류
- 픽스처: `fixtures/` (번호·이름은 가짜로 바꿔 넣었습니다)

## APK v1.3 — 보류
- 안드로이드 소스가 저장소에 없고, 기존 `KTS` 서명키(META-INF/KTS.RSA)의 열쇠 파일·비밀번호를 이 회차에서 확인하지 못했습니다.
- 다른 키로 서명하면 폰에서 **덮어 설치가 안 됩니다**(지우고 다시 설치 → 앱 안 기록 삭제). 그래서 만들지 않았습니다.
- 키를 찾으면: v1.2 APK를 풀어 `assets/realty_parser.html`의 규칙 `<script>`를 `realty_rules_inject.js` 내용으로 바꾸고 versionName `1.3`으로 다시 묶어 같은 키로 서명합니다.
- 그때까지 폰에서는 웹 `https://autooneclick.com/realty/`가 새 규칙을 씁니다.
- 알림 전달기(카톡·문자 알림 → 매물장)는 `apk/notifier/` 에 따로 있습니다.
