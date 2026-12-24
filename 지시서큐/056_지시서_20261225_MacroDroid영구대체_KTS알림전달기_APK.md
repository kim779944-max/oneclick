# 지시서 056 — `MacroDroid` 영구 대체 — 자체 안드로이드 `KTS 알림전달기` APK (초경량 Kotlin · GitHub Actions 자동 빌드) — 2026-12-25

> **필수 규칙 (모든 코드·지시서 공통)**
> ※ 라이브러리·API 사용 부분은 context7로 최신 문서 확인 후 작성할 것
> ※ 영구 검수 헌법(565): 손님이 돈 주고 사서 사용할 때 돈이 안 아까워야 하고, 산 목적을 바로 해결할 수 있어야 해
> ※ 전 앱 UI 원칙(609): 화면 고정 · 버튼 최소화 · 반투명 스위치 · 상황 연동 노출(최대 노출 금지)

> **출처**: 대표님 지시 2026-12-25 00:25 KST `[#151100] 코드시켜` · 적립메모 `642` — 「MacroDroid 영구 대체 — 자체 KTS 매물수집기 알림 전달 전환」 (계기: `"근데 매크로드로이드 없이 안 돼?"` → `"지금부터 준비해 우리 것으로"` — 3일마다 만료·광고 연장·결제 회피)
> **실측: 2026-12-25 00:35~00:45 KST · main HEAD `79a5fc5`** (2026-12-24 14:11 UTC, `055-2·3 매물장 … — 시야`) · `지시서큐/` 대기 **053 1건** · 054 완료 · `055`는 시야 매물장 작업(커밋 `d128537`·`79a5fc5`)이 이미 사용 → **이 지시서가 056** (지니가 2026-12-25 00:45 KST 푸시)

| # | 확인한 것 | 실측값 (2026-12-25 00:35~00:45 KST · GitHub API·raw·공식 문서·라이브 GET) |
|---|---|---|
| 1 | 기존 도구 | `MacroDroid`(`com.arlosoft.macrodroid` v5.61.10) — 무료 기간이 **3일마다 만료**돼 앱 자체가 자동 비활성화(`Free days have expired - disabling MacroDroid`). 12-24 23:46 본폰 점검: 만료 배너 · 매크로 `카톡매물자동`·`SMS매물자동` 둘 다 ON이지만 **`실행된 적 없음`**(이력 0건) · 알림 접근 ON · 배터리 `최적화` 상태. 23:52 무료 광고 연장으로 3일 복구 → **12-27~28경 다시 만료** |
| 2 | 12-24~25 실측 | 23:56 파라오→본폰 문자 수신 확인 · **MacroDroid 미발동**(시스템 로그·사용자 로그 0건). 추정: 삼성 메시지 **RCS(채팅+)**로 들어와 일반 SMS 트리거 미탐. **12-25 00:14 `SMS매물자동` HTTP `[테스트]` 1회 → `POST https://oneclick-4ex.pages.dev/api/listing2` HTTP 200** — 서버 수신 경로·주소·PIN은 정상 |
| 3 | 서버 상태 (12-25 00:38 GET) | `GET https://oneclick-4ex.pages.dev/api/listing2` → **200** `{"ok":true,"ready":{"kv":true,"pin":true,"ai":true}}` (0.10초) · `functions/api/listing2.js` **380줄** |
| 4 | 서버 intake 계약 (`listing2.js` 4~6 · 41~45 · 141~168 · 322~328 · 343~348줄) | `POST` JSON `{mode:"intake", pin, source:"sms"\|"kakao", sender, phone, text}` · 인증: `x-kts-pin` 헤더 **또는** 본문 `pin` == `MASTER_PIN` (**intake 모드만**) · 응답: 200 `{ok:true,added:true,rev,title}` / 200 `{ok:true,skipped:true,reason:"non_listing"\|"duplicate"}` / 401 `{ok:false,code:"bad_token"}` / 400 `bad_text`·`bad_mode` / 413 `too_long` / 503 `kv_fail`·`kv_missing` · `text` trim 후 **8000자 clip** · `sender` **60자 clip** · `phone` 없으면 `""` |
| 5 | `ping` 모드 함정 (`listing2.js` 322~328 · 343줄) | `mode:"ping"`은 `tokOk`(마스터 토큰)만 허용 — **PIN만으로는 401** → 앱의 `연결 테스트`는 `intake` + 매물로 안 읽히는 문구로 해야 200이 온다 |
| 6 | `연결 테스트` 안전 문구 (`listing2.js` 146~147줄) | `parseOne049`가 매물로 못 읽는 문장(`"연결 테스트"`)이면 서버가 KV를 건드리지 않고 `skipped non_listing` 200을 돌려준다 |
| 7 | `apk/collector/README.md` | `KTS 매물수집기 v1.2`(`realty/KTS_매물수집기_v1.2_debug.apk` 120,113B)는 WebView + `assets/realty_parser.html` 구조 · **안드로이드 소스가 저장소에 없음** · 기존 `KTS` 서명키(`META-INF/KTS.RSA`)의 열쇠 파일·비번 미확인 → v1.3 **보류** 상태("다른 키로 서명하면 덮어 설치 불가") |
| 8 | 저장소 APK 선례 | `apk/sender`(Java · Gradle 없음 · SDK 도구 aapt2/javac/d8/zipalign/apksigner + JDK17 · debug 키) · `apk/sender2`(같은 방식 + PC 순수 Java 단위 시험 `EngineTest.java`) · 저장소에 커밋된 APK 6개(74~152KB) |
| 9 | `.github/workflows/` | 7개(`api-watch`·`backup`·`naver-cafe-watch`·`policy-news`·`qa-404`·`realty-scan`·`sns-draft`) — **APK 빌드 워크플로 없음** (신규 1개) |
| 10 | GitHub Actions 러너 | `ubuntu-latest`에 Android SDK 사전 설치(`ANDROID_HOME`·`ANDROID_SDK_ROOT` 설정) · 보강 `android-actions/setup-android@v4` · JDK 17 `actions/setup-java@v4` |
| 11 | 버전 (2026-12-25 · 공식 문서 실측) | Kotlin **2.5.0**(2026-12-02) · AGP **9.6.0**(2026-12-17 문서 · Gradle 9.9.3 · JDK 17 · KGP 기본 2.5.0·최소 2.2.10) · WorkManager **2.12.0**(2026-09-23 · minSdk 24 · compileSdk 33+) |
| 12 | `EncryptedSharedPreferences` 상태 | `androidx.security:security-crypto` **1.1.0**(2025-07-30)에서 **모든 API deprecated**("Use `android.content.SharedPreferences` instead" · 2025-04-09 alpha07부터 Android Keystore 직접 사용 권고) → **Android Keystore AES-GCM 직접 구현을 1순위**, security-crypto는 선택(경고 감수) |
| 13 | 알림 구조 (공개 문서·사례) | 카톡 `com.kakao.talk`: `android.title`(방 이름/1:1 상대 이름) · `android.text`(본문) · `android.subText`(방 이름, Android 11+) · `MessagingStyle`이면 `android.messages` 배열 · **그룹 요약 알림은 `flags = FLAG_GROUP_SUMMARY(0x200)`이고 extras가 비어 있다** · 삼성 메시지 `com.samsung.android.messaging` · 구글 메시지 `com.google.android.apps.messaging` — **알림 기반이라 일반 SMS·삼성 채팅+(RCS) 둘 다 같은 앱 알림으로 잡힌다** |
| 14 | 번호 | `지시서큐/` 파일: `053_…` 1건 + `README.md` + `완료/` · 054는 `완료/`에 있음 · `055`는 시야 매물장 커밋(`d128537`·`79a5fc5`)이 사용 → 겹침을 피해 **056** |

### 대표님 지시 (원문·취지)

- `[#151100] 코드시켜` — 적립메모 `642`("`MacroDroid` 영구 대체 — 자체 안드로이드 앱")을 **지시서로 만들어 GitHub `지시서큐/`에 올린다**.
- 취지: `MacroDroid` 무료 3일 만료·광고 연장·결제 없이, **만료 0 · 광고 0 · 0원**인 우리 앱 하나로 카톡·문자·삼성 RCS(채팅+) 알림을 받아 `/api/listing2`(`intake`)로 바로 보낸다.
- 승인 범위는 **이 지시서 1건을 `지시서큐/`에 올리는 것까지**(지니가 2026-12-25 00:45 KST 푸시). 실행은 PC `코드`가 큐 규칙대로 집어서 한다. 라이브 사이트·기존 앱 코드·배포·폰 제어·결제는 이 지시서로 승인되지 않는다.

---

## 0. 한 줄 정의

**`MacroDroid`를 영구히 대체할 초경량 네이티브 앱 `KTS 알림전달기`(`apk/notifier/`, Kotlin)를 새로 만들어 GitHub Actions로 APK를 자동 빌드하고, 알림 접근으로 카톡(`com.kakao.talk`)·문자·RCS(`com.samsung.android.messaging` · `com.google.android.apps.messaging`) 알림을 받아 `POST https://oneclick-4ex.pages.dev/api/listing2`(`mode:"intake"`)로 전송한다. 화면은 한 장(스위치·상태 배지·PIN·연결 테스트·최근 로그 10줄), 만료 0 · 광고 0 · 결제 0원. 라이브 사이트·기존 앱 코드는 한 줄도 건드리지 않는다.**

원칙 다섯:

1. **라이브 0 · 기존 앱 코드 0 · 배포 0** — 저장소에서 새로 쓰거나 바꾸는 것은 `apk/notifier/**` · `.github/workflows/apk-notifier.yml` · 결과 보고서 · `ops/status.json` · `ops/brief/2026-12-25.md` · `apk/collector/README.md` 한 줄 · `지시서큐/README.md` · 이 지시서 `완료/` 이동뿐.
2. **B안이 기본** — PC에 v1.2 원본 소스·`KTS` 서명키가 **둘 다** 있을 때만 A안(v1.3 업그레이드). 5분 안에 판정하고, 하나라도 없으면 곧바로 B안으로 간다(멈추지 않는다).
3. **비밀 0** — PIN·실명·휴대폰 번호·토큰·keystore 비번을 코드·문자열·gradle·워크플로·문서·화면·로그·스크린샷 어디에도 넣지 않는다. PIN은 **사용자가 앱 화면에서 직접 입력**한다.
4. **초경량** — 의존성은 `androidx.work:work-runtime-ktx` 1개(선택 `security-crypto`), HTTP는 `HttpURLConnection`, JSON은 `org.json`, UI는 XML 1장. Compose·AppCompat·OkHttp·광고·결제 SDK 없음.
5. **지어낸 수치 0** — 버전·크기·해시·시험 개수는 명령 출력·`aapt2`·`apksigner`·`gh run`·`sha256sum`에서 나온 실측만. 못 잰 것은 `못 쟀음(사유)`으로 적는다.

---

## 1. 범위 · 손대지 않는 것

| 구분 | 파일 |
|---|---|
| **신규(저장소)** | `apk/notifier/**` (Kotlin 프로젝트 전체 · `README.md` · 단위 시험) · `.github/workflows/apk-notifier.yml` · `CLAUDE_RESULT_20261225_KTS알림전달기_APK.md` |
| **수정 허용** | `ops/status.json`(트랙 1줄 + `updated`·`updatedBy`) · `ops/brief/2026-12-25.md`(한 줄) · `apk/collector/README.md`("알림 전달기는 `apk/notifier/`" 한 줄) · `지시서큐/README.md` · 이 지시서를 `지시서큐/완료/`로 이동 |
| **수정 0 (절대)** | 배포되는 사이트 파일 전부 — `index.html` · `listing2/*` · `functions/*`(특히 `functions/api/listing2.js`) · `area/*` · `deep/*` · `shared/*` · `master.js` · `catalog.json` · `ops/index.html` · `sitemap.xml` · `robots.txt` · 기존 `apk/sender*`·`apk/collector`(README 한 줄 외) |
| **외부 0** | 결제 0 · 광고 0 · Play 스토어 0 · 계정 로그인 0 · 폰 원격 제어 0 · MacroDroid 설정·삭제 0 |
| **폰(대표님 몫)** | APK 설치 · 알림 접근 허용 · 배터리 제한 없음 · PIN 입력 · 실제 카톡/문자 수신 시험 · MacroDroid 끄기 |

---

## 2. 전략 판정 — A안 / B안 (5분 안에 결정)

| 안 | 조건 | 내용 |
|---|---|---|
| **A안** (조건부) | PC(`DESKTOP-02`)에 ① `KTS 매물수집기 v1.2` **안드로이드 원본 소스**(빌드 가능한 트리)와 ② 기존 **`KTS` 서명키**(keystore/jks + 별칭 + 비번)가 **둘 다** 있을 때 | `KTS 매물수집기 v1.3`으로 업그레이드 — 기존 WebView 파서(`assets/realty_parser.html`)는 그대로 두고 `NotificationListenerService` + 아래 3-2~3-6 규칙의 전송·화면·보안을 추가. `versionCode` +1 · `versionName "1.3"` · **같은 `KTS` 키로 서명**(덮어 설치 유지). 산출물 `KTS_매물수집기_v1.3_*.apk` |
| **B안** (**기본·권장**) | 원본 소스·서명키 중 하나라도 없을 때 | **`apk/notifier/`**에 초경량 네이티브 Kotlin **`KTS 알림전달기`** 신규 제작 + GitHub Actions(`.github/workflows/apk-notifier.yml`)로 디버그/릴리스 APK 자동 빌드. 패키지 `com.kts.notifier` · 앱 이름 `KTS 알림전달기` |

- 서명키 상태·비번은 보고서에 적지 않는다("원본 있음/없음 · 키 있음/없음"만).
- **A안에서 키가 없으면 v1.3을 다른 키로 만들지 않는다** — `apk/collector/README.md`가 이미 "덮어 설치 불가"로 보류한 상태다. 곧바로 B안.
- 어느 안이든 3-3(전송 스펙)·3-4(중복·재시도)·3-5(화면 4요소)·3-6(보안)·3-7(빌드 검증)은 **똑같이** 지킨다.

---

## 3. B안 사양 — `apk/notifier/` (`KTS 알림전달기` v1.0)

### 3-1. 프로젝트 구조 · 버전 · 빌드

```
apk/notifier/
  settings.gradle.kts · build.gradle.kts · gradle.properties
  gradlew · gradle/wrapper/gradle-wrapper.properties (+ gradle-wrapper.jar)
  app/build.gradle.kts · app/proguard-rules.pro
  app/src/main/AndroidManifest.xml
  app/src/main/java/com/kts/notifier/
    MainActivity.kt             — 1장 화면(딥네이비·오렌지)
    NotifierListenerService.kt  — NotificationListenerService
    Payload.kt                  — 순수 함수: 패키지→source · 요약 거르기 · 중복 키 · JSON 본문 · 응답 분류 (Android import 0)
    Dedup.kt                    — 10초 중복 캐시(LRU 64)
    QueueStore.kt               — 파일 큐(최대 50건 · 24시간 TTL)
    UploadWorker.kt             — WorkManager 전송 · 지수 백오프
    PinVault.kt                 — Android Keystore AES-GCM 암호화 저장
    LogStore.kt                 — 최근 10줄(시각 · source · 코드만)
  app/src/main/res/             — layout 1개 · values(strings·colors·themes) · mipmap(런처 아이콘 — `apk/sender2/.../mipmap-*` PNG 재사용 가능)
  app/src/test/java/com/kts/notifier/  PayloadTest.kt · QueueStoreTest.kt (JVM 단위 시험)
  README.md                     — 빌드 · 설치 · 권한 · 서명 · 큐 · 보안 한 장
```

- `applicationId` `com.kts.notifier` · `versionName "1.0"` · `versionCode 1` · **minSdk 24** · `compileSdk`/`targetSdk`은 러너에 설치된 플랫폼으로 확정(참고 35, 상한 37 — `sdkmanager --list`로 확인). `targetSdk`를 올리기 전에 context7로 Android 16/17의 `NotificationListenerService`·배터리 최적화 변경 사항 확인.
- 버전 기준(실측 11·12행): Kotlin 2.5.0 · AGP 9.6.0(Gradle 9.9.3 · JDK 17 · 내장 Kotlin) · WorkManager 2.12.0. **context7로 호환 조합을 확인해 고정**하고, 빌드 로그에 실제 버전을 남긴다. 버전을 지어내지 않는다. AGP 9.x 내장 Kotlin과 KGP 선언은 공식 문서대로 하나만.
- 의존성: `androidx.work:work-runtime-ktx` · `kotlin-stdlib` · `testImplementation junit:junit:4.13.2`. (PIN 암호화는 **Android Keystore 직접 구현 1순위** — 12행. `security-crypto`는 선택이며 쓰면 deprecated 경고를 보고서에 한 줄.)
- `.gitignore`(apk/notifier): `build/` · `.gradle/` · `local.properties` · `*.keystore` · `*.jks` · `*.apk`(산출물 커밋 금지 — Release 자산으로).
- Manifest: `android:allowBackup="false"` · `android:usesCleartextTraffic="false"` · 권한은 `INTERNET` · `ACCESS_NETWORK_STATE` · `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`만. **SMS/연락처/통화 권한 0**(알림 접근만 쓴다).

### 3-2. 알림 수신 규칙 (`NotifierListenerService`)

| 알림 패키지 | `source` | 비고 |
|---|---|---|
| `com.kakao.talk` | `kakao` | 카카오톡 |
| `com.samsung.android.messaging` | `sms` | 삼성 메시지 — 일반 SMS + **채팅+(RCS)** |
| `com.google.android.apps.messaging` | `sms` | 구글 메시지 — 일반 SMS + RCS |
| 그 밖(우리 앱 포함) | 무시 | — |

수신 처리 순서(`onNotificationPosted`):

1. 앱 ON/OFF 스위치(`enabled`)가 꺼짐 → 무시.
2. 위 표에 없는 패키지 → 무시.
3. `(notification.flags and Notification.FLAG_GROUP_SUMMARY) != 0` → **무시**(그룹 요약은 extras가 비어 있다 — 13행).
4. **sender(알림 제목)**: `EXTRA_TITLE`(`android.title`) → 없으면 `EXTRA_CONVERSATION_TITLE` → 없으면 `EXTRA_MESSAGES` 마지막 항목의 sender. `trim()` 후 60자.
5. **text(알림 본문)**: `EXTRA_TEXT` → 비었으면 `EXTRA_BIG_TEXT` → 비었으면 `EXTRA_MESSAGES`(Bundle[]) 마지막 항목의 `text`. `trim()` 후 8000자. **빈 문자열이면 무시**.
6. 중복(3-4) → 무시.
7. PIN이 저장돼 있지 않으면 보내지 않고 로그 1줄 `PIN 미설정`만 남긴다(본문 저장 0).
8. 큐에 넣고 `UploadWorker`를 깨운다.
9. 카톡을 보고 있는 중(채팅방이 화면에 떠 있음)에는 카톡이 알림을 안 띄워 잡히지 않는다 — **알려진 한계**로 README·보고서에 한 줄.
10. 여러 메시지가 한 알림으로 합쳐져 오면 `BIG_TEXT` 전체를 한 건으로 보낸다(임의로 쪼개지 않는다).

### 3-3. 전송 스펙 (기존 서버 `functions/api/listing2.js` 호환 — 4~6행)

```
POST https://oneclick-4ex.pages.dev/api/listing2
Content-Type: application/json; charset=utf-8
Accept: application/json
User-Agent: KTS-Notifier/1.0

{"mode":"intake","pin":"<사용자 입력 PIN>","source":"kakao","sender":"<알림 제목>","phone":"","text":"<알림 본문>"}
```

- 주소는 **`oneclick-4ex.pages.dev`** 고정(`autooneclick.com/api/*`는 GitHub Pages라 405). `phone`은 빈 문자열 `""`(sender에 제목을 담는다 — 4행).
- 인증은 **본문 `pin` 하나만** 쓴다(`x-kts-pin` 헤더 안 씀 — 서버는 둘 다 허용, 322~328줄).
- 타임아웃: 연결 10초 · 읽기 15초. 요청·응답 본문(PIN 포함)을 logcat에 절대 찍지 않는다.
- 응답 분류표:

| 응답 | 뜻 | 처리 |
|---|---|---|
| 200 `{ok:true,added:true,…}` | 매물로 들어감 | 성공 · 로그 `200` · 큐에서 삭제 |
| 200 `{ok:true,skipped:true,reason:"duplicate"}` | 이미 있는 매물 | 성공 · 로그 `200·중복` · 삭제(재시도 금지) |
| 200 `{ok:true,skipped:true,reason:"non_listing"}` | 매물 아님 | 성공 · 로그 `200·통과` · 삭제(재시도 금지) |
| 401 `{ok:false,code:"bad_token"}` | PIN 틀림 | **재시도 금지** · 로그 `401` · 화면 배지 `PIN 확인` · 그 항목 삭제, 남은 큐 전송 중단 |
| 400 `bad_text`·`bad_mode` · 413 `too_long` · 503 `kv_missing` | 영구 오류 | 재시도 금지 · 로그 코드만 · 삭제 |
| 429 · 5xx · 503 `kv_fail` | 일시 오류 | 큐 유지 · 지수 백오프 재시도 |
| 연결 실패 · 타임아웃 | 일시 오류 | 큐 유지 · 재시도 |

### 3-4. 중복 방지 · 실패 재시도

- **10초 중복 차단**: 키 = `sha256("$source\u0000$sender\u0000$text")` 앞 32자(16진수). 메모리 LRU 64개 `(키, 시각)` — 같은 키가 **10,000ms 안**이면 버린다. 10초가 지나면 다시 보낸다(서버 `duplicate`가 2차 안전망).
- **큐**: `filesDir/queue.json` — `[{id, ts, source, sender, text, attempts}]` · 최대 50건(넘치면 오래된 것부터 버리고 로그 1줄) · **24시간 TTL**(만료 항목 삭제). 전송 성공·영구 오류 항목은 **본문까지 바로 삭제** — 보낸 알림 본문을 남기지 않는다.
- **`UploadWorker`(WorkManager)**: `Constraints(NetworkType.CONNECTED)` · 고유 작업 이름 `"kts-notifier-upload"` · `ExistingWorkPolicy.KEEP` · 큐를 FIFO로 1건씩, 건 사이 500ms 간격 · 일시 오류면 `Result.retry()` · `setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 10초, MILLISECONDS)` · 시도 8회 넘으면 버리고 로그 `재시도 초과` · 401을 만나면 그 회차 중단.
- 연결이 끊겼다 돌아오면 WorkManager가 이어서 보낸다.

### 3-5. 화면 — 딱 1장 (609 · 575 원칙 · 딥네이비 `#0A1128` · 오렌지 `#FF6B00`)

위에서 아래로 4덩이, 다른 탭·메뉴·뒤로가기 없음. `onResume`마다 상태를 다시 읽는다.

| # | 요소 | 요구 |
|---|---|---|
| ① | **ON/OFF 스위치 + 상태 배지** | 반투명 스위치(오렌지) 1개. 배지 4개 — ㉠ `알림 접근 · 허용됨/꺼짐`(탭 → `Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS`) ㉡ `배터리 · 제한 없음/최적화됨`(탭 → `Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` `package:$packageName` URI, 예외 시 `ACTION_APPLICATION_DETAILS_SETTINGS`) ㉢ `마지막 전송 · 12-25 00:14`(없으면 `없음`) ㉣ `PIN 확인`(401일 때만 오렌지로) |
| ② | **PIN 칸** | 숫자 비밀번호 마스킹 입력(`numberPassword`) + `[저장]` 버튼. 저장된 PIN 값·자릿수는 화면에 다시 보여주지 않는다(`저장됨`만). 빈 값 저장은 삭제 확인. Keystore 암호화 저장(3-6). |
| ③ | **`연결 테스트` 버튼 1개** | PIN 저장돼 있을 때 활성. `{"mode":"intake","pin":<저장된 PIN>,"source":"sms","sender":"연결 테스트","phone":"","text":"연결 테스트"}` 1회 전송 → 결과 문구: `200 · 연결됨` / `401 · PIN이 맞지 않아요` / `응답 없음 · 네트워크를 확인해요`. **`mode:"ping"` 쓰지 말 것**(5행). 이 문구는 매물로 안 읽혀 KV를 건드리지 않는다(6행). |
| ④ | **최근 전송 로그 10줄** | 한 줄 = `시각 · 카톡/문자 · 코드` (예: `00:14 · 카톡 · 200`, `00:12 · 문자 · 200·중복`, `00:10 · 카톡 · 재시도 대기`, `PIN 미설정`). **본문·전화번호·PIN·이름 0.** 10개 넘으면 오래된 것부터 지운다. |

- 광고·결제·구독·매크로 편집기·여러 화면 없음. 문구는 쉬운 한국어, 내부 코드·모델명·원가 없음.

### 3-6. 보안 · 개인정보

- **PIN 저장**: Android Keystore에 AES-256-GCM 키(별칭 `kts_notifier_pin_v1`)를 만들고 PIN을 암호화해 `SharedPreferences("kts_notifier_prefs", MODE_PRIVATE)`에 Base64(IV‖암호문)로 보관. `allowBackup="false"`. PIN 원문을 파일·로그·크래시 메시지·화면에 남기지 않는다. (security-crypto를 쓰면 1.1.0 deprecated 경고를 감수하고 같은 격리 규칙.)
- **본문**: 알림 본문은 메모리와 앱 전용 큐 파일에만 잠깐 있고, 보내면 지운다. 화면·로그·공유 저장소·스크린샷에 0.
- **비밀 0**: 소스·문자열·테스트·gradle·워크플로·README·보고서·스크린샷에 PIN 리터럴·실명·휴대폰 번호·토큰·keystore 비번·`MASTER_PIN` 값 0건. 단위 시험의 PIN은 `"test-pin"` 같은 가짜 문자열만.
- **HTTPS만**(`usesCleartextTraffic=false`), 호스트는 `oneclick-4ex.pages.dev` 하나.
- **keystore 커밋 금지**(공개 저장소). 릴리스 서명 재료는 GitHub Secrets에만 — 이름: `KTS_NOTIFIER_KEYSTORE_BASE64` · `KTS_NOTIFIER_KEYSTORE_PASSWORD` · `KTS_NOTIFIER_KEY_ALIAS` · `KTS_NOTIFIER_KEY_PASSWORD`(값은 절대 문서·로그에 쓰지 않는다).
- 릴리스 빌드는 `isMinifyEnabled = true` + `shrinkResources = true`, `debuggable` 아님.

### 3-7. GitHub Actions 자동 빌드 — `.github/workflows/apk-notifier.yml`

- 이름 `⑧ KTS 알림전달기 APK 빌드` · 트리거 `workflow_dispatch`(입력 `build_type`: `both|debug|release`, 기본 `both`) + `push` 경로 `apk/notifier/**` · `.github/workflows/apk-notifier.yml`.
- `permissions: contents: write`(Release 자산용) · `runs-on: ubuntu-latest` · `timeout-minutes: 30`.
- 단계: `actions/checkout@v4` → `actions/setup-java@v4`(temurin 17) → `android-actions/setup-android@v4` → `./gradlew :app:testDebugUnitTest :app:assembleDebug :app:assembleRelease --no-daemon` → (Secrets가 있으면) 릴리스 서명 → `actions/upload-artifact@v4`(이름 `kts-notifier-apk-${{ github.run_number }}`, 경로 `apk/notifier/app/build/outputs/apk/**/*.apk`, 보관 90일) → **`notifier-latest` 태그 Release에 자산 업로드**(`gh release view/create` + `gh release upload --clobber`, prerelease) → `$GITHUB_STEP_SUMMARY`에 파일명·크기·sha256.
- 자산 이름: `KTS_알림전달기_v1.0_debug.apk`(디버그 서명) · 릴리스 서명이 되면 `KTS_알림전달기_v1.0.apk`. **APK 바이너리는 저장소에 커밋하지 않는다**(Release 자산 다운로드 링크가 폰 설치 주소: `https://github.com/kim779944-max/oneclick/releases/download/notifier-latest/…`).
- Secrets가 없으면 debug만 올리고 요약에 `릴리스 서명 없음(Secrets 미등록)`이라고 적는다. **디버그 서명은 러너마다 달라 다음 빌드에서 덮어 설치가 안 될 수 있다**(삭제 후 설치 — 앱 안 데이터는 PIN·로그뿐이라 손실 작음). 같은 서명을 유지하려면 Secrets 등록 후 릴리스 빌드를 받도록 README에 안내.
- 푸시 뒤 `gh workflow run apk-notifier.yml` → `gh run list`·`gh run watch`로 성공 확인 → `gh run download`로 APK 받아 `aapt2 dump badging` · `apksigner verify --print-certs` · `sha256sum` · `ls -l` 실측. **run URL·Release URL을 보고서에 적는다.**

---

## 4. A안 사양 (조건부 · PC에 원본 소스와 `KTS` 서명키가 둘 다 있을 때만)

- 기존 `KTS 매물수집기 v1.2` 소스 트리에서 `NotificationListenerService` + 3-2~3-6 규칙(수신 3패키지 · `FLAG_GROUP_SUMMARY` 무시 · `intake` POST · 10초 중복 · 파일 큐 + WorkManager 재시도 · 1장 화면 4요소 · Keystore PIN)을 추가한다. 기존 WebView 파서 자산은 건드리지 않는다.
- `versionCode` +1 · `versionName "1.3"` · **같은 `KTS` 키로 서명** · 산출물 `KTS_매물수집기_v1.3_*.apk`(저장소 커밋 0, Release 자산 또는 로컬 `realty/` 경로 안내만).
- 빌드가 PC에서만 되면 `.github/workflows/apk-notifier.yml`은 v1.3용으로 짜되 원본 소스가 저장소에 없다는 사실을 보고서에 적는다(워크플로가 헛돌면 `검수 대기` 사유).
- 검증 기준(5장 2~8번)과 보안 규칙(3-6)은 똑같이 적용. 서명키 비번·별칭은 보고서에 0.

---

## 5. 검증 시나리오 — 통과 기준

| # | 확인 항목 | 기대값 |
|---|---|---|
| 1 | 전략 판정 | A/B와 근거 한 줄(원본 있음/없음 · 키 있음/없음). 어느 쪽이든 지시서를 멈추지 않는다 |
| 2 | GitHub Actions | run 초록 · run URL · artifact 이름 · Release 자산 URL · `sha256sum` · `ls -l` 크기 실측 |
| 3 | APK 정적 | `aapt2 dump badging`: package `com.kts.notifier` · label `KTS 알림전달기` · versionName 1.0 · minSdk 24 · targetSdk 실측 · 권한은 `INTERNET`·`ACCESS_NETWORK_STATE`·`REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`만(**SMS·연락처·전화 권한 0**) · `apksigner verify` 통과 · `allowBackup=false`·`usesCleartextTraffic=false` |
| 4 | 단위 시험 (`./gradlew :app:testDebugUnitTest`) | `PayloadTest`·`QueueStoreTest` 전부 통과 — 패키지→source 3+1 · 요약 무시 · 제목/본문 우선순위(`TITLE→CONVERSATION_TITLE→MESSAGES`, `TEXT→BIG_TEXT→MESSAGES`) · 10초 중복(9.9초 차단 · 10.1초 통과) · JSON 이스케이프(따옴표·줄바꿈·이모지·한글) · text 8000자 clip · sender 60자 clip · 빈 본문 무시 · 응답 분류 8종(200 added / 200 duplicate / 200 non_listing / 401 / 400 / 413 / 5xx / 타임아웃) · 큐 50건 상한 · 24시간 TTL · 8회 시도 초과 삭제 |
| 5 | 서버 계약 (PC · 가짜 PIN만) | `curl -s -o /dev/null -w '%{http_code}'` 로 `{"mode":"intake","pin":"wrong","source":"sms","sender":"연결 테스트","phone":"","text":"연결 테스트"}` → **401** · `GET` → 200 `ready` 그대로. 실제 PIN 200은 12-25 00:14 실측(2행)으로 대신하고 보고서에 적는다 |
| 6 | 비밀 0 | 지시서·보고서·`apk/notifier/**`·워크플로·`unzip -p` APK 문자열에 PIN·실명·휴대폰 번호·토큰·`MASTER_PIN` 값 **0건** — grep 패턴 `01[016789][-. ]?[0-9]{3,4}[-. ]?[0-9]{4}` · `MASTER_PIN` 대입값 · keystore 비번 |
| 7 | 기존 0 | `git diff --stat`: 허용 파일 밖 0건 · `functions/api/listing2.js`·`listing2/*`·사이트 파일 변경 0 |
| 8 | 실기기 (대표님 몫 · `검수 대기`) | 폰 설치 → 알림 접근 허용 → 배터리 `제한 없음` → PIN 저장 → `연결 테스트` **200** → 카톡 1건 · 문자 1건(일반/RCS) 실제 수신 → `/listing2/`에 들어옴 → MacroDroid 끄고 대체 확인 |

---

## 6. 2중 검수 · 완료 처리

### 6-1. 2중 검수 (`CLAUDE.md` 4장)

- **1차(손)** — 빌드 로그 · 단위 시험 출력 · `aapt2 dump badging` · `apksigner verify --print-certs` · `sha256sum` · `gh run view --log` · 비밀 grep 결과를 `.claude/last-verify.json`에. 에뮬레이터가 PC에 있으면 홈 화면 스크린샷 1장(가짜 값만, PIN 마스킹 확인)을 `output/056_알림전달기_20261225/`에.
- **2차(눈)** — 스크린샷이 있으면 `POST https://oneclick-4ex.pages.dev/api/vision-qa` **회차당 1회 통합**. 스크린샷이 없으면(에뮬레이터 없음) 사유 한 줄 + `state: "검수 대기"`. **1차만으로 완료 처리 금지**(4-1). 실기기 설치·실제 수신은 대표님 몫이라 `검수 대기`로 남긴다.

### 6-2. 기록·보고

- 결과 보고서: `CLAUDE_RESULT_20261225_KTS알림전달기_APK.md` — ① 기준 틀 ② A/B 판정 ③ 산출물(워크플로 run URL · Release 다운로드 URL · APK 이름·크기·sha256·서명 지문) ④ 단위 시험 결과표 ⑤ 정적 검사(패키지·권한·보안 0건) ⑥ 서버 계약 실측 ⑦ 남은 일·대표님 몫(설치·권한·PIN·실제 카톡/문자 1건·MacroDroid 끄기).
- 이 지시서 → `지시서큐/완료/` 이동 · `지시서큐/README.md` 대기·완료 줄 갱신.
- `ops/status.json` tracks에 추가 (실제 결과에 맞게 `state`·`note`만 다듬는다. 막힌 항목은 `보류`):

```json
{"id":"z1225d056","name":"056 MacroDroid 영구 대체 — KTS 알림전달기 APK(Kotlin·GitHub Actions 자동 빌드)","state":"검수 대기","date":"2026-12-25","url":"<Release 자산 URL>","src":"apk/notifier/ · .github/workflows/apk-notifier.yml","note":"커밋 (실제 SHA) · N/N 단위 시험 · APK 이름·크기·sha256 · 실기기 설치는 대표님 몫 · 실명·번호·PIN 0"}
```

- `ops/brief/2026-12-25.md` 한 줄.
- 커밋 메시지: `056 MacroDroid 영구 대체 — KTS 알림전달기 APK (642)`
- 마지막에 `git status` · `git diff --stat`로 **허용 파일 밖 0건** 확인. 그리고 `CLAUDE.md` 8장 기본 단계 — 바탕화면·PC 정리(`/바탕화면정리`, 삭제 0건).

---

## 7. 하지 않는 것

- ❌ 라이브 사이트 · `functions/api/listing2.js` · `listing2/*` · `area/*` · `shared/*` 수정. 서버 엔드포인트 신설·`MASTER_PIN` 변경 요청.
- ❌ MacroDroid 삭제·설정 변경·결제·광고 연장(기존 매크로 2개는 대표님이 끌 때까지 그대로 둔다).
- ❌ 폰 원격 제어 · APK 설치 · 알림 접근 허용을 코드가 대신하기(대표님 몫).
- ❌ PIN·실명·휴대폰 번호·토큰·keystore 비번을 코드·문자열·테스트·gradle·워크플로·보고서·스크린샷·커밋에 넣기. **PIN 하드코딩 금지.**
- ❌ keystore · jks · `local.properties` 비번 커밋(공개 저장소). APK 바이너리 저장소 커밋.
- ❌ Play 스토어 업로드 · 광고 SDK · 결제 · 계정 로그인.
- ❌ OkHttp · Retrofit · Compose · AppCompat 등 불필요 의존성(WorkManager + 선택 security-crypto만).
- ❌ 알림 본문·전화번호·PIN을 로그·화면·공유 저장소·스크린샷에 저장·노출.
- ❌ `mode:"ping"`을 연결 테스트에 쓰기(PIN만으로는 401 — 5행).
- ❌ SMS/연락처/전화 권한 요청 — 알림 접근만 쓴다.
- ❌ 요약 알림(`FLAG_GROUP_SUMMARY`)을 매물로 보내기, 빈 본문 전송.
