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

  // 5) 언어 칸 [내 언어] ⇄ [상대 언어]: 제목 바로 아래로 옮겨 어떤 화면에서도 보이게 한다
  var bar = document.querySelector('.langbar'), head = document.querySelector('header');
  head.parentNode.insertBefore(bar, head.nextSibling);
  css.textContent += '.app>.langbar{margin:0 16px 8px;flex-shrink:0}';

  // 6) 고른 언어는 폰 저장소에도 남긴다(웹 저장은 앱이 바로 꺼지면 빠질 수 있음)
  var N = window.KTSNative;
  function known(c) { return LANGS.some(function (l) { return l.c === c; }); }
  function keepLangs() { try { N.keepLangs(state.my, state.lang); } catch (e) {} }
  try {
    var k = String(N.keptLangs()).split('|');
    if (known(k[0]) && known(k[1])) { state.my = k[0]; state.lang = k[1]; applyLangUI(); }
    else keepLangs();
  } catch (e) {}
  // 웹이 먼저 언어를 바꾸고 음성인식을 다시 켠다. 여기서는 저장하고, 예전 언어로 듣던 미완성 자막 줄을 치운다
  function changed() { keepLangs(); if (capLiveEl) { capLiveEl.remove(); capLiveEl = null; } }
  document.getElementById('selMe').addEventListener('change', changed);
  document.getElementById('selThem').addEventListener('change', changed);
  document.getElementById('btnSwap').addEventListener('click', changed);

  // 7) 12초 조용하면 다시 듣기: 웹은 늘 상대 언어로 켰다 → 지금 듣는 쪽 언어로
  window.armWatchdog = function () {
    clearInterval(watchdogT);
    watchdogT = setInterval(function () {
      if (!wanted || Date.now() - lastVoice < 25000) return;
      lastVoice = Date.now();
      try { N.stopListening(); N.startListening(currentLang()); } catch (e) {}
    }, 4000);
  };

  // 8) 자주 쓰는 일본어 인사말은 앱 안 사전으로 먼저(무료 번역 서버가 엉뚱한 답을 주는 말이 많음)
  var JA_KO = {
    'ありがとう': '고마워요', 'どうもありがとう': '정말 고마워요', 'ありがとうございます': '감사합니다',
    'どうもありがとうございます': '정말 감사합니다', 'ありがとうございました': '감사했습니다',
    'こんにちは': '안녕하세요', 'おはよう': '좋은 아침이에요', 'おはようございます': '좋은 아침입니다',
    'こんばんは': '안녕하세요', 'おやすみなさい': '안녕히 주무세요', 'さようなら': '안녕히 가세요',
    'はじめまして': '처음 뵙겠습니다', 'よろしくお願いします': '잘 부탁드립니다', 'すみません': '죄송합니다',
    'ごめんなさい': '미안합니다', 'はい': '네', 'いいえ': '아니요', '大丈夫です': '괜찮아요',
    'お願いします': '부탁합니다', 'いただきます': '잘 먹겠습니다', 'ごちそうさまでした': '잘 먹었습니다'
  };
  function jaKey(t) {
    return String(t).replace(/[\s。、.,!?！？〜~]/g, '')
      .replace(/[\u30A1-\u30F6]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); });
  }
  var baseTranslate = window.translate;
  window.translate = function (text, dir) {
    var p = pairFor(dir), k = jaKey(text);
    if (p.from === 'ja-JP' && p.to === 'ko-KR' && !(state.engine === 'gemini' && state.geminiKey)
        && Object.prototype.hasOwnProperty.call(JA_KO, k)) {
      if (window.__ktsLangs) window.__ktsLangs.mark(dir, '내장 사전');
      return Promise.resolve({ text: JA_KO[k], engine: '내장 사전' });
    }
    return baseTranslate(text, dir);
  };
})();
