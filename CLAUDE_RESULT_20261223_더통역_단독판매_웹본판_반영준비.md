# 결과 보고 — 051 더통역 단독 판매 · 웹 본판 반영

**상태: 검수 대기** — 웹 본판 교체와 앱 빌드는 끝남. 2차 비전은 3건 통합으로 1회 불렀지만 100초 안에 답이 없어 판정을 받지 못함(재호출하지 않음). 실제 마이크·이어폰·번역 서버로는 시험하지 못함.

- 본판: https://autooneclick.com/thetongyeok/ · 시험판: https://autooneclick.com/thetongyeok/test/
- main 커밋 `f07b407` · 사진 `ops/shots/20261223/051_*.png`

## 대표님이 아셔야 할 것
1. **웹은 첫날이 지나면 잠기는데, 앱이 아직 출시 전이라 그 손님은 결제할 곳이 없음.** 화면에는 `출시 준비 중`으로 안내함.
2. 예전에 좌우 분리를 켜 본 사람은 체험이 이미 끝난 것으로 나옴.
3. 웹은 이어폰과 스피커로 소리를 나눠 내지 못함. `내 이어폰·상대 스피커`는 앱에서만 됨. 웹 본판의 옛 좌우 분리는 화면에서 사라짐.
4. 시험판도 하루 뒤 잠김. 지금까지 시험판은 항상 풀려 있어 본판에 그대로 옮기면 잠금이 걸리지 않았기 때문.

## ① 기준 틀
- 시험판의 스위치 하나 화면을 본판으로 옮기고, 이름은 `더통역 — 내 이어폰·상대 스피커 통역`으로 통일.
- 첫날 하루 전체 기능 체험 → 9,900원 한 번 결제. 잠금은 통역과 영화 자막 모두에 걸림.

## ② 조심한 것 · 지시서에 없던 보완
- 시험판의 `항상 풀림` 한 줄을 뺌.
- 음성인식이 없는 브라우저 안내가 본판에서도 나오게 함.
- 앱 안에서는 웹 전용 코드가 작동하지 않게 함.
- 웹의 `← 쇼룸` 단추를 유지하고, 체험 안내 띠와 언어 칸 사이를 벌림.
- `나눠 끼기` 기능은 지우지 않고 설정 → 고급으로 옮김(이어폰이 있을 때만 보임).

## ③ 옛 표현 검색 (`좌우|나눠|동시통역|한 쪽씩|양쪽 귀`)
처리 전 53줄 → 처리 후 23줄. 처리 후 검색은 본판에 새로 놓은 파일까지 포함함.
남은 줄은 코드 설명글, 고급 설정의 `이어폰 나눠 끼기`, `이 브라우저는 소리를 나눠 보내지 못합니다` 안내, 통역과 무관한 경사도 문장임.

<details><summary>처리 전</summary>

```
thetongyeok/index.html:145:/* ---------- v1.2 소리 출력(좌우 분리) 표시 · 대화 자막 ---------- */
thetongyeok/index.html:195:    <i>이어폰 좌우 분리 동시통역 · 기기 음성인식으로 더 정확하게</i></span>
thetongyeok/index.html:320:        <button data-audio="split">좌우 분리</button>
thetongyeok/index.html:321:        <button data-audio="swap">좌우 바꾸기</button>
thetongyeok/index.html:325:      <small id="audioNote">좌우 분리: 왼쪽 = 손님 말을 내 언어로 통역한 소리, 오른쪽 = 내 말을 손님 언어로 통역한 소리. 좌우 바꾸기는 그 반대입니다. 
thetongyeok/index.html:340:      · 좌우 분리 모드에서는 읽어 줄 <b>번역 문장</b>을 무료 음성 변환 서버로 보내 소리 파일로 받습니다. [사전만]일 때는 보내지 않고 양쪽으로 읽습니다.<br>
thetongyeok/index.html:359:/* 좌우 분리 이용권: 처음 켠 날 하루 무료 체험 → 그 뒤 웹은 앱 안내, 앱은 9,900원 한 번 결제로 계속 */
thetongyeok/index.html:1347:/* ── v1.2 소리 출력: 원래대로 / 좌우 분리 / 좌우 바꾸기 ─────────────
thetongyeok/index.html:1455:  if (NATIVE && typeof NATIVE.speakPan === 'function') {      /* 새 APK가 좌우 지정을 지원하면 그쪽으로 */
thetongyeok/index.html:1460:  if (!ctx) why = '이 브라우저는 좌우 분리 소리를 지원하지 않습니다';
thetongyeok/index.html:1471:    } else why = '좌우 분리 음성을 받지 못했습니다';
thetongyeok/index.html:1509:  else note.textContent = '이 기기에서는 좌우 소리 테스트를 할 수 없습니다.';
thetongyeok/index.html:1536:  else if (state.audioMode === 'split') { t = '좌우 분리 · 왼쪽 손님 / 오른쪽 사장님'; cls = 'split'; }
thetongyeok/index.html:1537:  else { t = '좌우 바꿈 · 왼쪽 사장님 / 오른쪽 손님'; cls = 'split'; }
thetongyeok/index.html:1551:  if (inApp()) return '<b>좌우 분리</b> 무료 체험(첫날 하루)이 끝났어요 · <b>' + (a.price || '9,900원') + '</b> 한 번 결제로 
thetongyeok/index.html:1553:  return '<b>좌우 분리</b> 무료 체험(첫날 하루)이 끝났어요 · 구글 플레이 <b>더통역 앱</b>에서 계속 쓸 수 있어요(출시 준비 중)';
thetongyeok/index.html:1560:/* 좌우 분리 버튼들: 잠겼으면 자물쇠, 체험 중이면 안내 */
thetongyeok/index.html:1572:  else if (a.why === 'trial') n.innerHTML = '<b>오늘 하루 좌우 분리 무료 체험 중</b>' + (inApp() ? ' · 내일부터는 ' + (a
thetongyeok/index.html:1573:  else if (a.why === 'new') n.innerHTML = '<b>좌우 분리는 처음 켠 날 하루 무료</b>로 써 볼 수 있어요. ' + n.dataset.base;
thetongyeok/index.html:1583:      setStatus($('#talkStatus'), '<b>좌우 분리 무료 체험 시작</b> · 오늘 하루 쓸 수 있어요');
thetongyeok/test/app-inject.js:7:  // 1) 앱에서는 외부 음성 서버(/api/tts)를 쓰지 않는다. 좌우 분리 음성은 기기 음성(KTSNative.speakPan)으로만.
thetongyeok/test/app-inject.js:10:  // 2) 좌우 소리 테스트도 기기 음성으로
thetongyeok/test/app-inject.js:20:        if (note) note.textContent = '이 휴대폰에서는 좌우 소리 테스트를 할 수 없습니다.';
thetongyeok/test/app-inject.js:32:  try { var f = document.querySelector('footer'); if (f) f.textContent = '기기 음성인식 · 이어폰 좌우 분리 동시
thetongyeok/test/app-main.js:3:   - [이어폰 나눠 끼기]를 켜면 양쪽 귀에 서로 다른 말(좌우 분리 — 웹의 체험·결제 판단을 그대로 거친다)
thetongyeok/test/app-main.js:4:   - 이어폰이 있으면 내가 말할 때 이어폰 마이크로 듣는다(나눠 끼기는 폰 마이크)
thetongyeok/test/app-main.js:21:  var left = true;                     // 나눠 끼기: 나는 왼쪽
thetongyeok/test/app-main.js:90:    if (a.why === 'new') { markTrial(); msg('<b>이어폰 나눠 끼기 무료 체험 시작</b> · 오늘 하루 무료, 그 뒤에는 ' + (a.pr
thetongyeok/test/app-main.js:99:      if (mode === 'split') { var s = btn('⇄', function () { setLeft(!left); }); s.id = 'kFlip'; s
thetongyeok/test/app-main.js:100:      var h = btn('나눠 끼기', function () { setShare(mode !== 'split'); }, mode === 'split'); h.id =
thetongyeok/test/web.js:2:   화면·버튼은 앱과 같은 파일(app-langs/app-inject/app-main)을 그대로 쓴다. 좌우 분리, 이어폰 마이크, Whisper 는 APK 에만 있다. */
thetongyeok/test/index.html:145:/* ---------- v1.2 소리 출력(좌우 분리) 표시 · 대화 자막 ---------- */
thetongyeok/test/index.html:195:    <i>이어폰 좌우 분리 동시통역 · 기기 음성인식으로 더 정확하게</i></span>
thetongyeok/test/index.html:320:        <button data-audio="split">좌우 분리</button>
thetongyeok/test/index.html:321:        <button data-audio="swap">좌우 바꾸기</button>
thetongyeok/test/index.html:325:      <small id="audioNote">좌우 분리: 왼쪽 = 손님 말을 내 언어로 통역한 소리, 오른쪽 = 내 말을 손님 언어로 통역한 소리. 좌우 바꾸기는 그 반대
thetongyeok/test/index.html:340:      · 좌우 분리 모드에서는 읽어 줄 <b>번역 문장</b>을 무료 음성 변환 서버로 보내 소리 파일로 받습니다. [사전만]일 때는 보내지 않고 양쪽으로 읽습니다.<br
thetongyeok/test/index.html:360:/* 좌우 분리 이용권: 처음 켠 날 하루 무료 체험 → 그 뒤 웹은 앱 안내, 앱은 9,900원 한 번 결제로 계속 */
thetongyeok/test/index.html:1348:/* ── v1.2 소리 출력: 원래대로 / 좌우 분리 / 좌우 바꾸기 ─────────────
thetongyeok/test/index.html:1456:  if (NATIVE && typeof NATIVE.speakPan === 'function') {      /* 새 APK가 좌우 지정을 지원하면 그쪽으로 */
thetongyeok/test/index.html:1461:  if (!ctx) why = '이 브라우저는 좌우 분리 소리를 지원하지 않습니다';
thetongyeok/test/index.html:1472:    } else why = '좌우 분리 음성을 받지 못했습니다';
thetongyeok/test/index.html:1510:  else note.textContent = '이 기기에서는 좌우 소리 테스트를 할 수 없습니다.';
thetongyeok/test/index.html:1537:  else if (state.audioMode === 'split') { t = '좌우 분리 · 왼쪽 손님 / 오른쪽 사장님'; cls = 'split'; }
thetongyeok/test/index.html:1538:  else { t = '좌우 바꿈 · 왼쪽 사장님 / 오른쪽 손님'; cls = 'split'; }
thetongyeok/test/index.html:1552:  if (inApp()) return '<b>좌우 분리</b> 무료 체험(첫날 하루)이 끝났어요 · <b>' + (a.price || '9,900원') + '</b> 한 번
thetongyeok/test/index.html:1554:  return '<b>좌우 분리</b> 무료 체험(첫날 하루)이 끝났어요 · 구글 플레이 <b>더통역 앱</b>에서 계속 쓸 수 있어요(출시 준비 중)';
thetongyeok/test/index.html:1561:/* 좌우 분리 버튼들: 잠겼으면 자물쇠, 체험 중이면 안내 */
thetongyeok/test/index.html:1573:  else if (a.why === 'trial') n.innerHTML = '<b>오늘 하루 좌우 분리 무료 체험 중</b>' + (inApp() ? ' · 내일부터는 '
thetongyeok/test/index.html:1574:  else if (a.why === 'new') n.innerHTML = '<b>좌우 분리는 처음 켠 날 하루 무료</b>로 써 볼 수 있어요. ' + n.dataset.b
thetongyeok/test/index.html:1584:      setStatus($('#talkStatus'), '<b>좌우 분리 무료 체험 시작</b> · 오늘 하루 쓸 수 있어요');
index.html:551:    <a href="/thetongyeok/"><b>통역기</b><span>좌우 분리 통역</span></a>
index.html:1232:    return '<div class="big">평균 ' + (+o.avg).toFixed(1) + '° <small>필지 안 전체 평균</small></div><div class="grid">' + 
```
</details>

<details><summary>처리 후</summary>

```
thetongyeok/app-inject.js:7:  // 1) 앱에서는 외부 음성 서버(/api/tts)를 쓰지 않는다. 좌우 분리 음성은 기기 음성(KTSNative.speakPan)으로만.
thetongyeok/app-inject.js:10:  // 2) 좌우 소리 테스트도 기기 음성으로
thetongyeok/app-main.js:3:   - 설정 → 고급의 [이어폰 나눠 끼기]를 켜면 양쪽 귀에 서로 다른 말(웹의 체험·결제 판단을 그대로 거친�
thetongyeok/app-main.js:4:   - 이어폰이 있으면 내가 말할 때 이어폰 마이크로 듣는다(나눠 끼기는 폰 마이크)
thetongyeok/app-main.js:21:  var left = true;                     // 나눠 끼기: 나는 왼쪽
thetongyeok/app-main.js:354:    if (dev.ear) { var h = btn('이어폰 나눠 끼기', function () { setShare(mode !== 'split'); }, mode === 'spl
thetongyeok/index.html:145:/* ---------- v1.2 소리 출력(좌우 분리) 표시 · 대화 자막 ---------- */
thetongyeok/index.html:1363:/* ── v1.2 소리 출력: 원래대로 / 좌우 분리 / 좌우 바꾸기 ─────────────
thetongyeok/index.html:1471:  if (NATIVE && typeof NATIVE.speakPan === 'function') {      /* 새 APK가 좌우 지정을 지원하면 그쪽으로 */
thetongyeok/index.html:1476:  if (!ctx) why = '이 브라우저는 소리를 나눠 보내지 못합니다';
thetongyeok/test/app-inject.js:7:  // 1) 앱에서는 외부 음성 서버(/api/tts)를 쓰지 않는다. 좌우 분리 음성은 기기 음성(KTSNative.speakPan)으로�
thetongyeok/test/app-inject.js:10:  // 2) 좌우 소리 테스트도 기기 음성으로
thetongyeok/test/app-main.js:3:   - 설정 → 고급의 [이어폰 나눠 끼기]를 켜면 양쪽 귀에 서로 다른 말(웹의 체험·결제 판단을 그대로 거
thetongyeok/test/app-main.js:4:   - 이어폰이 있으면 내가 말할 때 이어폰 마이크로 듣는다(나눠 끼기는 폰 마이크)
thetongyeok/test/app-main.js:21:  var left = true;                     // 나눠 끼기: 나는 왼쪽
thetongyeok/test/app-main.js:354:    if (dev.ear) { var h = btn('이어폰 나눠 끼기', function () { setShare(mode !== 'split'); }, mode ===
thetongyeok/test/index.html:145:/* ---------- v1.2 소리 출력(좌우 분리) 표시 · 대화 자막 ---------- */
thetongyeok/test/index.html:1363:/* ── v1.2 소리 출력: 원래대로 / 좌우 분리 / 좌우 바꾸기 ─────────────
thetongyeok/test/index.html:1471:  if (NATIVE && typeof NATIVE.speakPan === 'function') {      /* 새 APK가 좌우 지정을 지원하면 그쪽으로 */
thetongyeok/test/index.html:1476:  if (!ctx) why = '이 브라우저는 소리를 나눠 보내지 못합니다';
thetongyeok/test/web.js:2:   화면·버튼은 앱과 같은 파일(app-langs/app-inject/app-main)을 그대로 쓴다. 이어폰 나눠 끼기, 이어폰 마이크, Whis
thetongyeok/web.js:2:   화면·버튼은 앱과 같은 파일(app-langs/app-inject/app-main)을 그대로 쓴다. 이어폰 나눠 끼기, 이어폰 마이크, Whisper �
index.html:1233:    return '<div class="big">평균 ' + (+o.avg).toFixed(1) + '° <small>필지 안 전체 평균</small></div><div class="grid">' + 
```
</details>

## ④ 시험판 검수
- 시험판 23/23, 본판 21/21, 만료·앱 연결 8/8 통과. 마이크와 번역은 가짜로 넣어 시험함.
- 첫 화면 스위치 하나, 한 마디 뒤 상대 듣기로 복귀, 8초 무음 복귀, 영화 자막, 만료 잠금, 콘솔 에러 0, 가로 넘침 0.
- 라이브 본판·시험판: 390·1280px에서 200, 콘솔 에러 0, 가로 넘침 0.

## ⑤ 본판 교체: 완료
쇼룸 타일도 `더통역 / 내 이어폰·상대 스피커 통역`으로 바꿈(루트 `index.html` 한 줄).

## ⑥ 스토어 문서 (`apk/thetongyeok/store/`)
- `02` 설명문: 새 이름(21자)·짧은 설명(49자), 스위치 하나 사용법, 이용 요금. Whisper는 `준비 중`으로 적음.
- `04` 사용설명서: 스위치 하나 순서로 앞부분을 새로 씀.
- `01` 등록 순서: 상품 이름을 `더통역 전체 기능 이용권`으로 바꿈.
- 세 문서의 옛 표현(좌우 분리·한 쪽씩·동시통역·나눠 끼기) 0건.

## ⑦ Whisper(영화 영어 듣기) 방식 — 대표님 결정 필요
| 안 | 방식 | 장점 | 단점·위험 |
|---|---|---|---|
| A | 앱에 82MB 모델을 넣음 | 설치하면 바로 영화 모드 | 앱·저장소가 커지고 빌드가 느려짐. Play 용량 한도는 이번에 확인하지 않음 |
| B | 처음 쓸 때 내려받음 | 앱이 가벼움 | 내려받을 서버·통신량, 실패와 저장 공간 안내가 필요 |
| C | 지금처럼 모델 없이 | 바꿀 것 없음 | 폰 음성인식이라 Whisper의 장점을 못 냄 |

## ⑧ 앱 브랜치
- `feat/tongyeok-app` 커밋 `78071d5cebcef3dbc9b51d007d07973e3f822773`
- 앱 빌드(APK·AAB) 성공: https://github.com/kim779944-max/oneclick/actions/runs/51338648338

## 다음 단계
- 상품 ID `split_unlock`은 이름과 달리 이제 전체 이용권을 뜻함. Google Play 결제 화면 금액이 최종임.
- 지시서 범위 밖이라 남긴 옛 문구: 앱 안의 `app-main.js`(첫 화면 `나눠 끼기`)·`app-inject.js`, `store/05` 대본, `store/images` 그림. **스토어에 올리기 전에 바꿔야 함.**
