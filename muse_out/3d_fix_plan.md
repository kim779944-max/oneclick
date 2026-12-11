# 3D 뷰·드론 뷰 고치기 계획

> 기준: 저장소 실제 파일 코드만 읽음 (2026-12-12, 라이브 실행·실기기 테스트는 안 함)
> - `tour/index.html` — 리얼리티 드론 뷰 페이지, `[입체 사진 | 드론 뷰]` 스위치, `#droneBox`
> - `shared/drone3d.js` — `KTSDrone.view(el, {lat, lon} | {q}, opts)`
> - `shared/tour.js` — `KTSTour.loadThree()`
> - `slope/index.html` — 경사도 3D, 커스텀 WebGL `V3` / `v3draw()` / `#cv3d`
> 아래 "원인"은 코드에서 확인한 것만 적었다. "고칠 부분"은 수정 방향이지, 이미 고친 코드가 아니다.

## 1. 화면이 아예 안 뜨는 경우

### 1-1. Three.js CDN이 막히면 3D·드론 뷰가 둘 다 멈춘다
- 위치: `shared/tour.js` — `KTSTour.loadThree()`
- 코드: `THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js'`, `new Function('u','return import(u)')(THREE_URL)`로 동적 import. 실패 시 `Promise.reject`만 하고, 로컬 three.js 대체 경로가 없다.
- 위치: `shared/drone3d.js` — `KTSDrone.view()` 안 `root.KTSTour.loadThree()` 호출. 실패하면 `fail('위성 사진을 받지 못했습니다…')`가 아니라 three 로드 실패 경로로 빠진다.
- 고칠 부분: `shared/tour.js` `loadThree()` — jsdelivr 실패 시 `/shared/three.module.min.js` 같은 로컬 사본으로 1회 폴백. `shared/drone3d.js` `view()` — three 로드 실패를 위성 실패와 구분해 "입체 화면을 열 수 없습니다. 위성 사진으로 보여 드립니다" 안내를 띄울 것. 카톡 인앱·삼성 인터넷·오프라인에서 먼저 확인할 것.

### 1-2. 위성·지형 타일을 못 받으면, 드론 뷰가 준비 화면에서 멈춘다
- 위치: `shared/drone3d.js` — `view()` 안 `stitch()`, `geocode()`, `parcel()`
- 코드: 위성은 Vworld WMTS Satellite → 실패 시 Esri 순서로 `stitch()`를 최대 4번까지 다시 시도한다. `stitch()`는 타일 수가 100장을 넘으면 바로 `null`을 반환한다. 지오코딩·필지 경계는 Vworld JSONP(`jsonp()`, 9초 타임아웃)라서, 키·도메인·네트워크가 막히면 `parcel()`은 `null`로만 처리된다.
- 고칠 부분: `shared/drone3d.js` `view()` — 위성 4번 재시도 전에 "위성 받는 중" 진행 상태를 숫자로 보여줄 것. `stitch()` — 100장 제한에 걸리면 줌을 한 단계 낮춰서 다시 시도할 것. `geocode()` — parcel 실패 후 road 실패까지 가면, 주소 입력값을 그대로 보여주고 다시 입력하게 할 것.

### 1-3. 경사도 3D는 Vworld 키·도메인에 묶여 있다
- 위치: `slope/index.html` — `V3` / `v3sat` 타일 로딩
- 코드: 위성 타일 URL이 `https://api.vworld.kr/req/wmts/1.0.0/<S.key>/Satellite/...` 형태다. `onerror`에서는 `fail=true`만 표시하고, Esri 같은 대체 위성은 없다. 드론 뷰(`shared/drone3d.js`)와 달리 경사도 3D에는 위성 폴백이 없다.
- 고칠 부분: `slope/index.html` `v3sat` 로딩 — Vworld 타일 실패 시 Esri World Imagery로 1회 폴백. 키가 막혔을 때는 "위성 사진을 받지 못했습니다"라는 문구를 3D 캔버스 위에 직접 보여줄 것.

## 2. 버벅거리는 경우

### 2-1. 드론 뷰 텍스처가 너무 크다
- 위치: `shared/drone3d.js` — `view()` 안 `TW = Math.min(2048, maxTex())`
- 코드: 위성 텍스처를 기기 한도까지 2048px로 받는다. 지형은 65×65 격자(`N = 65`)이고, `PlaneGeometry(2*E, 2*E, N-1, N-1)`로 그린다. `ren.setPixelRatio(Math.min(2, devicePixelRatio || 1))`라서 저가폰에서는 2048 텍스처 + DPR 2 조합이 무겁다.
- 고칠 부분: `shared/drone3d.js` — 화면 너비가 480px 이하면 `TW`를 1024로 낮출 것. `setPixelRatio`를 1.5로 제한하는 옵션을 둘 것. 회전 중에는 텍스처를 다시 받지 않는 구조라서, 처음 로딩만 가볍게 하면 된다.

### 2-2. 경사도 3D가 그릴 때마다 캔버스 크기를 다시 잰다
- 위치: `slope/index.html` — `v3draw()`
- 코드: `v3draw()` 안에서 매번 `d = Math.min(2, window.devicePixelRatio || 1)`로 계산하고, `cv3.width/height`가 다르면 다시 설정한다. 그릴 때마다 `gl.viewport()`·`gl.clear()`·정점 버퍼 바인딩을 전부 다시 한다.
- 고칠 부분: `slope/index.html` `v3draw()` — 캔버스 크기 변경은 `resize` 이벤트에서만 하고, `v3draw()`에서는 그리기만 할 것. `V3.dirty`가 true일 때만 다시 그리고, 회전이 멈추면 `requestAnimationFrame`을 멈출 것.

### 2-3. WebGL 컨텍스트가 끊기면 3D가 사라진다
- 위치: `slope/index.html` — `V3` 정리 코드
- 코드: 정리할 때 `WEBGL_lose_context` 확장으로 `loseContext()`를 부르고, `V3.gl = null`로 만든 뒤 `#cv3d` 캔버스를 새로 만든다. 컨텍스트가 저절로 끊겼을 때 다시 만드는 경로가 코드에서 바로 보이지 않는다.
- 고칠 부분: `slope/index.html` — `#cv3d`에 `webglcontextlost`·`webglcontextrestored` 리스너를 달 것. 끊기면 "3D 화면을 다시 여는 중입니다"를 보여주고, 복원되면 `v3draw()`를 다시 부를 것.

## 3. 각도·터치가 막히는 경우

### 3-1. 드론 뷰 각도는 50°로 잠겨 있다 — 버그가 아니라, 설명이 부족하다
- 위치: `shared/drone3d.js` — `ptrMove()`, `view()` 안 `ELV = 50`
- 코드: `ptrMove()`에서 세로 움직임은 버린다. 주석에 "006 — 세로 성분은 버린다(각도 50° 잠금)"이라고 적혀 있다. `st.el = 50`으로 고정돼 있다.
- 고칠 부분: `shared/drone3d.js` — 각도를 바꾸고 싶으면 `ELV`를 35~65° 범위에서 조절할 수 있는 버튼을 둘 것. 바꾸지 않는다면, 화면 안내 문구에 "각도는 드론처럼 50° 고정, 세로 끌기는 각도가 안 바뀝니다"를 그대로 둘 것.

### 3-2. 드론 뷰 터치 손가락 추적이, 손가락 순서에 의존한다
- 위치: `shared/drone3d.js` — `ptrSet()` / `ptrMove()` / `tEnd()`
- 코드: 터치일 때는 `ptrSet('t' + i, ...)`로 손가락 "순서"를 키로 쓴다. 손가락을 뗐다 다시 대면 순서가 바뀌어, 핀치 거리(`pinch0`)가 튈 수 있다. `touchstart`는 `{ passive: true }`인데 `touchmove`는 `e.preventDefault()`를 부른다. 캔버스에 `touch-action: none`이 코드에서 확인되지 않아, 브라우저 스크롤과 터치가 겹칠 수 있다.
- 고칠 부분: `shared/drone3d.js` `ptrSet()` — `'t' + i` 대신 `e.touches[i].identifier`를 키로 쓸 것. `tour/index.html` `#droneBox` / `#pvDrone` CSS에 `touch-action: none`을 넣을 것. 핀치 시작 시 `pinch0`·`r0`를 다시 잡는 것은 지금 구조를 유지할 것.

### 3-3. 경사도 3D 터치가, 브라우저 스크롤과 겹칠 수 있다
- 위치: `slope/index.html` — `V3` 포인터 처리 (`pointerdown` / `pointermove` / `pointerup` / `wheel`, 더블탭 `v3reset()`)
- 코드: 포인터로 회전·줌·더블탭 초기화를 처리한다. 캔버스 `#cv3d`에 `touch-action: none`이 코드에서 바로 확인되지 않는다. `wheel`은 `e.preventDefault()`로 막지만, 터치 스크롤은 별도로 막지 않는다.
- 고칠 부분: `slope/index.html` `#cv3d` CSS에 `touch-action: none`을 넣을 것. 한 손가락은 회전, 두 손가락은 줌이라는 안내를 3D 화면 위에 한 줄로 둘 것.

### 3-4. 미리보기·전체화면 전환 때 크기가 안 맞는다
- 위치: `tour/index.html` — `#droneBox.kts-tour` CSS, `shared/drone3d.js` — `rs()` / `placeBar()`
- 코드: `#droneBox` 높이가 `min(72vh, calc(100vw*0.95))`로 정해진다. 전체화면 버튼은 `requestFullscreen()`을 부른 뒤 60ms 뒤에 `rs()`를 부른다. 전체화면이 거부되면 클래스만 바뀌고 크기가 안 맞을 수 있다.
- 고칠 부분: `shared/drone3d.js` — 전체화면 전환 후 `rs()`를 60ms 한 번이 아니라, `resize` 이벤트에서도 부를 것. `tour/index.html` — `#droneBox` 높이를 `aspect-ratio: 4/3` 기준으로만 두지 말고, 전체화면일 때는 `100vh`로 바꿀 것.

## 4. 고치는 순서

1. `shared/tour.js` `loadThree()` — three.js 로컬 폴백 (안 뜨는 문제 1순위)
2. `shared/drone3d.js` `ptrSet()` — 터치 identifier로 바꾸기 + `tour/index.html` `touch-action: none`
3. `slope/index.html` `#cv3d` — `touch-action: none` + 위성 Esri 폴백
4. `shared/drone3d.js` — 저가폰 텍스처 1024 제한 + 진행 상태 표시
5. `slope/index.html` `v3draw()` — 크기 변경을 resize로 옮기기 + 컨텍스트 복원 리스너
6. 각도 조절 버튼은, 태수님이 "50° 고정"을 풀기로 하면 그때 넣는다
