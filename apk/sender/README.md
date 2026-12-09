# KTS 문자발송기 — 안드로이드 앱 소스 (461 · 2026-12-09)

웹 `/sender/`를 WebView로 띄우는 껍데기입니다. 화면은 웹 한 벌만 고칩니다.
앱이 하는 일은 세 가지뿐입니다: ① 파일 선택창 ② 문자앱 열기(사진·번호·문구 인텐트) ③ 기록 CSV 저장.
**직접 발송(SEND_SMS) 권한은 없습니다** — 기본 문자앱을 열기만 하고, 보내기 버튼은 대표님이 누릅니다.

## 빌드
```bash
bash apk/sender/build_apk.sh      # → sender/KTS_문자발송기_v1.0_debug.apk
```
- Gradle 없이 Android SDK 34 build-tools(aapt2·d8·zipalign·apksigner) + JDK 17 로 빌드합니다(인터넷 불필요).
- androidx 를 쓰지 않으려고 FileProvider 대신 `ShareProvider`(cache/share 의 사진만 읽기 전용)를 넣었습니다.

## 서명 주의
- debug 키(`~/.android/debug.keystore`)로 서명합니다. **다른 PC·다른 키로 다시 빌드하면 덮어 설치가 안 됩니다**(지우고 설치 → 앱 안 명단·기록 삭제).
- 다시 빌드할 때는 `AndroidManifest.xml` 의 `versionCode`/`versionName` 을 올리고(예: 2 / 1.1) **같은 PC**에서 빌드한 뒤, 대표님께 미리 알립니다.

## 브리지 `window.KTSApp`
`version()` · `deviceInfo()` · `messagingApp()` · `rememberApp(pkg)` · `markNoAddress(pkg)` · `send(phone, body, imageDataUrl, pkg)` → `opened|no_app|too_big|error:…` · `copy(text)` · `saveFile(name, dataUrl)` · `reload()`

## 문자앱 열기 3경로
| 경로 | 인텐트 | 번호 | 사진 |
|---|---|---|---|
| A | ACTION_SEND image/jpeg + EXTRA_STREAM + sms_body + address | 앱에 따라 | 됨 |
| A-2 | A 에서 address 만 뺌([사진이 안 붙었어요] 한 번 누르면 그 앱은 이후 A-2) | 빔(복사해 둠) | 됨 |
| B | ACTION_SENDTO smsto: + sms_body ([글자만 열기]) | 됨 | 안 됨 |
