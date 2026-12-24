# KTS 알림전달기 v1.0 (지시서 056 · 642)

카카오톡·문자(삼성 채팅+/RCS 포함) **알림**을 받아 매물장(`/api/listing2`, `intake`)으로 보내는 앱입니다.
MacroDroid 를 대신합니다. 만료·광고·결제가 없습니다. 패키지 `com.kts.notifier` · 안드로이드 7.0(API 24) 이상.

## 폰에 설치
1. 폰에서 내려받기: https://github.com/kim779944-max/oneclick/releases/download/notifier-latest/KTS_Notifier_v1.0_debug.apk
2. 파일을 눌러 설치합니다(`출처를 알 수 없는 앱` 허용이 필요할 수 있습니다).
3. 앱을 열어 `알림 접근` 배지 → **KTS 알림전달기** 허용.
   - 안드로이드 13 이상에서 `제한된 설정`이라고 막히면: 폰 설정 → 애플리케이션 → KTS 알림전달기 → 오른쪽 위 ⋮ → `제한된 설정 허용` 뒤 다시 시도합니다.
4. `배터리` 배지 → `제한 없음`(허용).
5. PIN 입력 → `저장` → `연결 테스트` → `200 · 연결됨` 확인.
6. 카톡·문자가 한 건씩 매물장에 들어오는지 본 다음 MacroDroid 를 끕니다. 둘을 함께 켜 두면 같은 글이 두 번 가지만 서버가 중복으로 거릅니다.

## 무엇을 보내나
- 대상 앱: `com.kakao.talk` → `kakao` · `com.samsung.android.messaging`, `com.google.android.apps.messaging` → `sms`. 그 밖은 무시합니다.
- 앱은 매물인지 가리지 않습니다. 스위치가 켜져 있으면 **위 앱의 모든 알림 글(개인 대화 포함)** 이 우리 서버로 가고, 매물이 아닌 글은 서버가 저장하지 않고 버립니다.
- 그룹 요약 알림·빈 글·10초 안의 같은 글은 보내지 않습니다.

## 알려진 한계
- 카톡방을 **화면에 띄워 보고 있는 동안**에는 카톡이 알림을 만들지 않아 잡히지 않습니다.
- 알림을 꺼 둔 방, 알림에 내용 표시를 끈 앱의 글은 잡을 수 없습니다.
- 안드로이드 15 이상은 인증번호 같은 민감한 알림의 내용을 가려서 넘길 수 있습니다.

## 큐·재시도
- 앱 전용 파일 `queue.json` 에 최대 50건 · 24시간. 보냈거나 보낼 수 없는 글은 본문까지 바로 지웁니다.
- 연결이 없거나 서버가 바쁘면 10초부터 두 배씩 늘려 다시 보내고, 8번 실패하면 버립니다.
- 401(PIN 틀림)은 다시 보내지 않습니다. PIN 을 다시 저장하면 남은 글이 이어서 갑니다.

## 보안
- PIN 은 Android Keystore(AES-256-GCM)로 암호화해 폰 안에만 둡니다. 코드·로그·화면에는 없습니다.
- 권한은 인터넷·네트워크 상태·배터리 예외 요청입니다(전송을 이어 가려고 WorkManager 가 `WAKE_LOCK`·`RECEIVE_BOOT_COMPLETED`·`FOREGROUND_SERVICE` 를 스스로 더합니다). SMS·연락처·전화 권한은 없습니다.
- HTTPS 만, 주소는 `oneclick-4ex.pages.dev` 하나입니다.

## 빌드
- `apk/notifier/**` 를 `main` 에 푸시하면 GitHub Actions `⑧ KTS 알림전달기 APK 빌드`가 시험·빌드·Release 업로드까지 합니다.
- 직접: `./gradlew :app:testDebugUnitTest :app:assembleDebug` (JDK 17 · Android SDK 필요).
- 버전: AGP 9.5.0(내장 Kotlin — 9.6.0 은 2026-12-25 현재 rc01 까지만 배포) · Gradle 9.9.3 · WorkManager 2.12.0 · compileSdk 36 · targetSdk 35.
- GitHub 가 자산 파일명의 한글을 지우기 때문에 파일명은 영문이고, Release 화면의 이름표만 한글입니다.

## 서명
- 지금 올라가는 것은 디버그 서명입니다. 빌드할 때마다 서명이 달라 **새 판은 지우고 다시 설치**해야 할 수 있습니다(PIN 재입력·권한 재허용).
- 덮어 설치를 유지하려면 GitHub Secrets 4개를 등록합니다: `KTS_NOTIFIER_KEYSTORE_BASE64` · `KTS_NOTIFIER_KEYSTORE_PASSWORD` · `KTS_NOTIFIER_KEY_ALIAS` · `KTS_NOTIFIER_KEY_PASSWORD`. 그다음 빌드부터 `KTS_Notifier_v1.0.apk`(릴리스 서명)가 함께 올라갑니다.
- 서명 열쇠와 비밀번호는 저장소에 절대 커밋하지 않습니다.
