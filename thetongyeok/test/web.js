/* 더통역 웹판(본판·시험판 공용): 앱(APK)의 폰 기능 자리에 브라우저의 마이크·음성을 끼운다.
   화면·버튼은 앱과 같은 파일(app-langs/app-inject/app-main)을 그대로 쓴다. 이어폰 나눠 끼기, 이어폰 마이크, Whisper 는 APK 에만 있다. */
(function () {
  if (window.KTSNative) return;      // 앱 안에서는 진짜 폰 기능을 덮지 않는다
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition, SS = window.speechSynthesis;
  var EARKEY = 'thetongyeok-test.ear', LK = 'thetongyeok-test.langs';
  function get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function put(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function call(n) { var a = [].slice.call(arguments, 1); setTimeout(function () { if (window[n]) window[n].apply(null, a); }, 0); }

  var ear = get(EARKEY) === '1';
  function devs() { return JSON.stringify({ ear: ear, ext: false, list: ear ? [{ key: 'web', label: '이어폰', kind: 'ear' }] : [] }); }

  /* 듣기 */
  var rec = null, want = false, lang = 'en-US', again = null, talking = false, fails = 0;
  function off() { clearTimeout(again); var r = rec; rec = null; if (r) { r.onend = r.onresult = r.onerror = r.onstart = null; try { r.abort(); } catch (e) {} } }
  function on() {
    off();
    if (!want || !SR || (talking && !ear)) return;
    var r = rec = new SR(), seen = '';
    r.lang = lang; r.interimResults = true; r.continuous = false;
    r.onstart = function () { call('__ktsSpeech', 'ready', ''); };
    r.onresult = function (e) {
      fails = 0;
      var t = '', fin = false;
      for (var i = 0; i < e.results.length; i++) { t += e.results[i][0].transcript; fin = e.results[i].isFinal; }
      seen = fin ? '' : t;
      if (t.trim()) call('__ktsSpeech', fin ? 'final' : 'partial', t.trim());
    };
    r.onerror = function (e) {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { want = false; call('__ktsSpeech', 'error', 'permission'); }
      else if (e.error !== 'no-speech' && e.error !== 'aborted') fails++;
    };
    r.onend = function () {
      if (rec !== r) return;
      rec = null;
      if (seen.trim()) call('__ktsSpeech', 'final', seen.trim());
      if (want) again = setTimeout(on, Math.min(5000, 250 + fails * 1000));
    };
    try { r.start(); } catch (e) { again = setTimeout(on, 800); }
  }

  /* 말하기: 차례대로. 이어폰이 없으면 말하는 동안 듣기를 쉰다(제 소리를 다시 듣지 않게) */
  var line = [], now = null;
  function voices() { return SS ? SS.getVoices() : []; }
  function base(c) { return String(c).replace('_', '-').toLowerCase().split('-')[0]; }
  function voice(c) {
    var v = voices(), full = String(c).toLowerCase();
    return v.filter(function (x) { return x.lang.replace('_', '-').toLowerCase() === full; })[0] || v.filter(function (x) { return base(x.lang) === base(c); })[0] || null;
  }
  function tell(type, it) {
    call('__ktsRoute', JSON.stringify({ type: type, why: '0', sink: ear && it.in ? 'ear' : 'spk', where: '브라우저 소리', 'in': it.in, pan: 0, test: !!it.test }));
  }
  function next() {
    if (now) return;
    if (!line.length) { if (talking) { talking = false; if (want && !rec) on(); } return; }
    var it = now = line.shift();
    if (!SS || !window.SpeechSynthesisUtterance) { now = null; tell('skip', it); next(); return; }
    talking = true; if (!ear) off();
    var u = new SpeechSynthesisUtterance(it.t), v = voice(it.l), t0, done = function (type) {
      if (now !== it) return;
      clearTimeout(t0); now = null; tell(type, it); next();
    };
    u.lang = it.l; if (v) u.voice = v; u.rate = 1; u.pitch = 1;
    u.onend = function () { done('played'); }; u.onerror = function () { done('skip'); };
    t0 = setTimeout(function () { try { SS.cancel(); } catch (e) {} done('skip'); }, 6000 + it.t.length * 350);
    SS.speak(u);
  }
  function hush() { line = []; now = null; try { if (SS) SS.cancel(); } catch (e) {} next(); }
  function say(t, l, isIn, test) { line.push({ t: String(t), l: l, 'in': !!isIn, test: test }); next(); }

  function none() {}
  window.KTSNative = {
    version: function () { return 'web'; }, isOnline: function () { return navigator.onLine !== false; },
    tick: function () { try { navigator.vibrate && navigator.vibrate(30); } catch (e) {} },
    isListening: function () { return want; }, isHeadsetOn: function () { return ear; },
    startListening: function (l) {
      if (!SR) { call('__ktsWebNote', '이 브라우저는 음성인식이 안 됩니다. 크롬이나 삼성 인터넷으로 열어 주세요. 버튼 모양은 그대로 보실 수 있습니다.'); return; }
      want = true; lang = l || lang; on();
    },
    stopListening: function () { want = false; off(); },
    earMic: none, cutAfter: none, ownEar: none, ownEarOn: function () { return false; }, hearGet: none, askHear: none,
    routeDevices: devs, routeKind: none, routeSet: hush, routeSpeak: function (t, l, i) { say(t, l, i); },
    routeTest: function (m, left, a, al, b, bl) { hush(); say(a, al, true, true); say(b, bl, false, true); },
    speak: function (t, l) { say(t, l, true); }, speakPan: function (t, l) { say(t, l, true, true); }, stopSpeaking: hush,
    localTranslate: function (t, a, b, id) { call('__ktsLocal', id, false, 'web'); },
    packRefresh: function () { call('__ktsPacks', JSON.stringify({ all: [], have: [], state: {} })); }, packGet: none, packDelete: none,
    askVoices: function (j) {
      if (!voices().length) return;
      var o = {}; JSON.parse(j).forEach(function (c) { o[c] = voice(c) ? 1 : 0; });
      call('__ktsVoices', JSON.stringify(o));
    },
    keptLangs: function () { return get(LK); }, keepLangs: function (a, b) { put(LK, a + '|' + b); }
    /* splitAccess·startTrial·buyUnlock 은 두지 않는다 → 웹의 첫날 하루 체험 판단(index.html)을 그대로 쓴다 */
  };
  if (SS && 'onvoiceschanged' in SS) SS.onvoiceschanged = function () { if (window.__ktsTtsReady) window.__ktsTtsReady(); };

  /* 웹에서는 쇼룸으로 돌아가는 단추를 살려 둔다(앱에서는 app-inject 가 숨긴다) */
  var home = document.createElement('style');
  home.textContent = 'html body .kux-free{margin:0 16px 8px}html body header a[href^="https://autooneclick.com"]{display:inline-flex!important}#kWebNote{padding:6px 16px;font-size:12.5px;line-height:1.5;color:#ffa347;background:#0f1c30}#kReady,#kPick label,#kList .pk{display:none!important}';
  document.head.appendChild(home);
  window.__ktsWebNote = function (t) {
    var app = document.querySelector('.app'), bar = document.getElementById('kWeb'), n = document.getElementById('kWebNote') || document.createElement('div');
    n.id = 'kWebNote'; n.textContent = t; app.insertBefore(n, bar ? bar.nextSibling : app.firstChild);
    if (typeof stopListening === 'function') (state.wantMovie ? stopMovie : stopListening)();      // '듣는 중'으로 남지 않게
  };

  /* 맨 위 얇은 줄: 이어폰 화면 바꿔 보기 + APK 받기 */
  window.__ktsWebBar = function (apk) {
    var s = document.createElement('style');
    s.textContent = '#kWeb{display:flex;align-items:center;gap:8px;flex-shrink:0;padding:4px 16px;font-size:12px;color:#b9c7db;background:#0f1c30;border-bottom:1px solid #22324e}'
      + '#kWeb b{color:#ffa347;font-weight:800;white-space:nowrap}#kWeb i{flex:1}#kWeb button,#kWeb a{height:32px;display:inline-flex;align-items:center;padding:0 10px;border:1px solid #22324e;border-radius:9px;background:none;color:#e9effb;font:700 12px inherit;font-family:inherit;text-decoration:none;white-space:nowrap}';
    document.head.appendChild(s);
    var d = document.createElement('div'); d.id = 'kWeb';
    d.innerHTML = '<b>시험용 웹판</b><i></i><button type="button"></button><a target="_blank" rel="noopener">APK 받기</a>';
    var b = d.querySelector('button'), app = document.querySelector('.app');
    function paint() { b.textContent = ear ? '🎧 이어폰 있음' : '📱 이어폰 없음'; b.setAttribute('aria-label', '이어폰 화면 바꿔 보기, 지금 ' + (ear ? '있음' : '없음')); }
    b.onclick = function () { ear = !ear; put(EARKEY, ear ? '1' : '0'); paint(); hush(); call('__ktsDevices', devs()); if (want) on(); };
    d.querySelector('a').href = apk; paint(); app.insertBefore(d, app.firstChild);
  };
})();
