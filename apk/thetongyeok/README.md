# 더통역 앱 (안드로이드) — 스테레오 좌우 분리판 v1.1

웹 더통역(`thetongyeok/index.html`)을 앱 안에 그대로 담고, 웹에 이미 있던 다리(`window.KTSNative`, `window.KTShttp`)를 기기 기능으로 채운 앱입니다. **웹 파일은 고치지 않습니다** — 빌드할 때 복사해 넣습니다.

| 기능 | 웹(브라우저) | 앱 |
|---|---|---|
| 음성인식 | 브라우저 Web Speech | 안드로이드 SpeechRecognizer(휴대폰 마이크) |
| 좌우 분리 음성 | 외부 음성 서버(/api/tts) + Web Audio | **기기 음성(TTS) + KEY_PARAM_PAN** — 외부 음성 서버 안 씀 |
| 번역 | MyMemory 무료 / 내 Gemini 키 | 같음(앱이 직접 요청, CORS 없음) |
| 이어폰 감지 | 장치 이름 짐작 | 실제 출력 장치(유선·블루투스 A2DP·USB) |
| 통역 음성 나오는 동안 | 계속 들음 | 잠깐 멈췄다가 다시 들음(자기 음성 재통역 방지) |

앱 전용 덧칠은 `app/src/main/assets/app-inject.js`(외부 음성 서버 끄기, 좌우 테스트를 기기 음성으로, 폰 소리 캡처 버튼 숨김).

## 좌우 분리 이용권 (v1.1)
- 앱은 **무료로 받고**, 좌우 분리는 **처음 켠 날 하루 무료 체험** → 그 뒤 **9,900원 한 번 결제(구글 플레이 결제, 평생)** 로 계속.
- 플레이 콘솔 → 수익 창출 → 인앱 상품(일회성 상품)에 **상품 ID `split_unlock`**, 가격 9,900원을 만들어 활성화해야 결제가 열립니다.
- 체험 날짜는 앱 저장소(SharedPreferences)에 남습니다. 앱 데이터를 지우거나 다시 설치하면 체험을 한 번 더 쓸 수 있는 한계가 있습니다(서버 기록 없음).
- 결제 여부는 매번 구글 플레이에 물어 확인(환불되면 다시 잠김). 웹 화면 쪽 판단은 `thetongyeok/index.html` 의 `splitAccess()`.
- 웹(브라우저)도 같은 하루 체험, 그 뒤엔 "구글 플레이 더통역 앱에서 계속" 안내.

## 빌드
- 자동: 이 폴더나 `thetongyeok/index.html` 을 푸시하면 GitHub Actions `더통역 앱 빌드 (APK·AAB)` 가 돌고, Artifacts 에 `thetongyeok-app.zip`(시험용 `thetongyeok-debug.apk` + 플레이용 `thetongyeok-unsigned.aab`)이 생깁니다.
- PC: Android Studio 로 `apk/thetongyeok` 폴더를 열거나 `gradle assembleDebug bundleRelease` (JDK 17+, Android SDK 36). 빌드 때 웹 원본을 `app/src/main/assets/www/` 로 복사합니다.
- 결제는 플레이에서 받은 앱에서만 동작합니다(시험은 내부 테스트 트랙 + 라이선스 테스터 계정).

## 서명
- APK 는 debug 키 — 휴대폰 시험용. 스토어에 못 올립니다.
- 플레이에는 AAB 를 **업로드 키**로 서명해 올립니다: `sign_aab.sh` (키 파일·비밀번호는 저장소에 절대 올리지 않음, `.gitignore` 처리).
- 새 버전마다 `AndroidManifest.xml` 의 `versionCode`(정수)와 `versionName` 을 올립니다.

## 알려진 한계
- 번역은 무료 MyMemory(하루 사용량 제한 있음). 유료 판매 전에 정식 번역 API(파파고·구글 클라우드 번역 등)로 바꾸는 것을 권합니다.
- 기기 음성에 해당 언어 데이터가 없으면 소리가 안 나옵니다(앱이 안내 문구를 띄움).
- 실물 휴대폰·블루투스 이어폰 검수 전입니다.
