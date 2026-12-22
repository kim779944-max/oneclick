# 더통역 앱 (안드로이드) — 스테레오 좌우 분리판 v1.0

웹 더통역(`thetongyeok/index.html`)을 앱 안에 그대로 담고, 웹에 이미 있던 다리(`window.KTSNative`, `window.KTShttp`)를 기기 기능으로 채운 앱입니다. **웹 파일은 고치지 않습니다** — 빌드할 때 복사해 넣습니다.

| 기능 | 웹(브라우저) | 앱 |
|---|---|---|
| 음성인식 | 브라우저 Web Speech | 안드로이드 SpeechRecognizer(휴대폰 마이크) |
| 좌우 분리 음성 | 외부 음성 서버(/api/tts) + Web Audio | **기기 음성(TTS) + KEY_PARAM_PAN** — 외부 음성 서버 안 씀 |
| 번역 | MyMemory 무료 / 내 Gemini 키 | 같음(앱이 직접 요청, CORS 없음) |
| 이어폰 감지 | 장치 이름 짐작 | 실제 출력 장치(유선·블루투스 A2DP·USB) |
| 통역 음성 나오는 동안 | 계속 들음 | 잠깐 멈췄다가 다시 들음(자기 음성 재통역 방지) |

앱 전용 덧칠은 `app/src/main/assets/app-inject.js`(외부 음성 서버 끄기, 좌우 테스트를 기기 음성으로, 폰 소리 캡처 버튼 숨김).

## 빌드
- 자동: 이 폴더를 푸시하면 GitHub Actions `더통역 앱 빌드 (APK·AAB)` 가 돌고, 실행 화면 Artifacts 에 `thetongyeok-app.zip`(시험용 APK + 플레이용 서명 전 AAB)이 생깁니다.
- PC: `ANDROID_HOME=… BUNDLETOOL=…/bundletool-all.jar bash apk/thetongyeok/build.sh` (android-36 플랫폼, build-tools 35 이상, JDK 17)

## 서명
- APK 는 debug 키 — 휴대폰 시험용. 스토어에 못 올립니다.
- 플레이에는 AAB 를 **업로드 키**로 서명해 올립니다: `sign_aab.sh` (키 파일·비밀번호는 저장소에 절대 올리지 않음, `.gitignore` 처리).
- 새 버전마다 `AndroidManifest.xml` 의 `versionCode`(정수)와 `versionName` 을 올립니다.

## 알려진 한계
- 번역은 무료 MyMemory(하루 사용량 제한 있음). 유료 판매 전에 정식 번역 API(파파고·구글 클라우드 번역 등)로 바꾸는 것을 권합니다.
- 기기 음성에 해당 언어 데이터가 없으면 소리가 안 나옵니다(앱이 안내 문구를 띄움).
- 실물 휴대폰·블루투스 이어폰 검수 전입니다.
