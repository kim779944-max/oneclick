/* 더통역 앱 전용 덧칠 — 웹 index.html 은 그대로 두고, 앱 안에서만 아래를 바꾼다. */
(function () {
  if (window.__ktsAppInjected) return;
  window.__ktsAppInjected = true;
  document.documentElement.classList.add('kts-app');

  // 1) 앱에서는 외부 음성 서버(/api/tts)를 쓰지 않는다. 좌우 분리 음성은 기기 음성(KTSNative.speakPan)으로만.
  try { window.ttsFromServer = function () { return Promise.reject(new Error('app-native-tts')); }; } catch (e) {}

  // 2) 좌우 소리 테스트도 기기 음성으로
  try {
    window.testSide = function (pan) {
      var note = document.getElementById('audioNote');
      var side = pan < 0 ? '왼쪽' : '오른쪽';
      var word = side + '입니다';
      try {
        window.KTSNative.speakPan(word, 'ko-KR', pan < 0 ? -1 : 1);
        if (note) note.textContent = side + ' 귀에서만 "' + word + '"가 들리면 정상입니다.';
      } catch (e) {
        if (note) note.textContent = '이 휴대폰에서는 좌우 소리 테스트를 할 수 없습니다.';
      }
    };
  } catch (e) {}

  // 3) 앱에서 안 되거나 필요 없는 웹 전용 버튼·안내는 숨긴다
  //    (폰 소리 캡처, 'APK 받기' 띠, 웹 쇼룸으로 가는 버튼)
  var css = document.createElement('style');
  css.textContent = '#btnPhone,.apkbar,header a[href^="https://autooneclick.com"]{display:none!important}';
  document.head.appendChild(css);

  // 4) 아래 안내 줄: 웹의 '무료·유료 API 없이' 문구 대신 앱 설명
  try { var f = document.querySelector('footer'); if (f) f.textContent = '기기 음성인식 · 이어폰 좌우 분리 동시통역'; } catch (e) {}
})();
