# KTS 문자발송기 v2 — SEND_SMS 자동 순차 (472 · 2026-12-10)

- 패키지 `com.kts.sender.v2` (v1 `com.kts.sender` 과 따로 설치됨) · minSdk 24 / targetSdk 34
- **이번 판은 미발송 판**: `Engine.ALLOW_REAL = false` — 설정을 어떻게 바꿔도 `SmsManager` 를 부르지 않는다(DRY_RUN 고정). 실제 발송은 대표님 승인 뒤 이 값을 `true` 로 바꾼 새 판으로.
- 엔진 `Engine.java` 는 안드로이드 의존성 0 → PC 단위 시험 `test/EngineTest.java`(50건 큐 · 5~10초 · 일시정지/이어서/중단 · 상한 20~200 · 21~08시 차단 · 수신거부 · (광고)/080 · CSV).
- 서비스 `SendService` — Foreground Service(dataSync) + 부분 WakeLock → 화면 꺼져도 진행, 알림 `보내는 중 12/50`. 상태는 prefs 에 저장 → 재시작 후 [이어서] 를 누르면 마지막 다음 번호부터.
- 화면 `assets/index.html` (딥네이비·오렌지) · 첫 설치 안내(문자 권한 → 배터리 최적화 해제 → 잠금화면 알림) · 브리지 `window.KTS2`.
- 사진(MMS): 이번 판에 없음 — 문구에 사진 링크를 넣는 LMS 방식을 다음 판에서 실측(보류).

```bash
bash apk/sender2/build_apk.sh     # → sender/KTS_문자발송기_v2.0_dry_debug.apk (debug 서명)
JDK=$LOCALAPPDATA/Android/jdk/jdk-17.0.21.1+2; mkdir -p apk/sender2/build_test && "$JDK/bin/javac" -encoding UTF-8 -d apk/sender2/build_test apk/sender2/app/src/main/java/com/kts/sender/v2/Engine.java apk/sender2/test/EngineTest.java && "$JDK/bin/java" -cp apk/sender2/build_test EngineTest
```
