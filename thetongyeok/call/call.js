/* 더통역 통역 통화 (시험판): 링크로 두 브라우저를 직접 잇는다. 글만 오가고 소리와 대화 내용은 어디에도 저장하지 않는다. */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); };
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition, SS = window.speechSynthesis;
  var LANG = [['ko-KR', '한국어'], ['en-US', 'English'], ['ja-JP', '日本語'], ['zh-CN', '中文(简体)'], ['zh-TW', '中文(繁體)'], ['vi-VN', 'Tiếng Việt'], ['th-TH', 'ไทย'], ['id-ID', 'Bahasa Indonesia'], ['ru-RU', 'Русский'], ['es-ES', 'Español'], ['fr-FR', 'Français'], ['de-DE', 'Deutsch'], ['mn-MN', 'Монгол'], ['uz-UZ', 'Oʻzbekcha']];
  var T = {
    ko: { h: '통역 통화 초대', p: '각자 자기 말로 말하면 서로의 말로 바뀝니다. 앱 설치도 가입도 없습니다.', l: '내가 쓰는 말', go: '시작', n: '말한 내용은 글로 바뀌어 상대에게 전달됩니다. 음성인식은 브라우저 회사 서버를, 번역은 외부 번역 서비스(MyMemory)를 거치며 그쪽에 남을 수 있습니다. 비밀 얘기는 하지 마세요.', c: '연결하는 중…', w: '상대를 기다리는 중…', on: '연결됨 · 말씀하세요', off: '연결이 끊겨 다시 잇는 중…', mic: '마이크 끄기', micx: '마이크 켜기', snd: '소리 끄기', sndx: '소리 켜기', end: '끝내기', send: '보내기', ty: '글자로 쓰기', eh: '통화가 끝났습니다', ep: '대화 내용은 저장하지 않았습니다.', full: '이미 다른 사람이 들어와 있는 통화입니다.', nosr: '이 브라우저는 음성인식이 안 됩니다. 크롬이나 사파리로 여시거나 글자로 써 주세요.', perm: '마이크가 막혀 있습니다. 브라우저 설정에서 허용해 주세요.', tr: '번역이 안 되어 원문을 보여 드립니다', ear: '이어폰을 끼면 더 잘 들립니다.' },
    en: { h: 'Interpreted call', p: 'Each person speaks their own language. No app, no sign-up.', l: 'My language', go: 'Start', n: 'What you say is turned into text and sent to the other person. Speech recognition uses your browser company’s servers and translation uses an outside service (MyMemory), which may keep the text. Please don’t share secrets.', c: 'Connecting…', w: 'Waiting for the other person…', on: 'Connected · Go ahead and speak', off: 'Connection lost. Reconnecting…', mic: 'Mic off', micx: 'Mic on', snd: 'Mute', sndx: 'Unmute', end: 'End', send: 'Send', ty: 'Type here', eh: 'Call ended', ep: 'This page did not save the conversation.', full: 'Someone else has already joined this call.', nosr: 'Speech recognition isn’t available here. Open this in Chrome or Safari, or type instead.', perm: 'The microphone is blocked. Please allow it in your browser settings.', tr: 'Translation failed. Showing the original', ear: 'Earphones make this work better.' },
    ja: { h: '通訳通話への招待', p: 'それぞれ自分の言葉で話せます。アプリも登録も不要です。', l: '自分の言語', go: '開始', n: '話した内容は文字になって相手に届きます。音声認識はブラウザ会社のサーバー、翻訳は外部サービス(MyMemory)を通り、そこに残る場合があります。秘密の話は避けてください。', c: '接続中…', w: '相手を待っています…', on: '接続しました · お話しください', off: '接続が切れました。再接続中…', mic: 'マイクOFF', micx: 'マイクON', snd: '音声OFF', sndx: '音声ON', end: '終了', send: '送信', ty: '文字で入力', eh: '通話が終了しました', ep: '会話は保存していません。', full: 'すでに別の人が参加しています。', nosr: 'このブラウザは音声認識に対応していません。ChromeかSafariで開くか、文字で入力してください。', perm: 'マイクが許可されていません。設定で許可してください。', tr: '翻訳できないため原文を表示します', ear: 'イヤホンの使用をおすすめします。' },
    zh: { h: '翻译通话邀请', p: '双方各说自己的语言。无需安装应用，无需注册。', l: '我的语言', go: '开始', n: '您说的话会变成文字发送给对方。语音识别经过浏览器公司的服务器，翻译经过外部服务(MyMemory)，内容可能被保留。请勿谈论机密。', c: '正在连接…', w: '正在等待对方…', on: '已连接 · 请讲话', off: '连接中断，正在重连…', mic: '关麦克风', micx: '开麦克风', snd: '关声音', sndx: '开声音', end: '结束', send: '发送', ty: '输入文字', eh: '通话已结束', ep: '对话内容未保存。', full: '已有其他人加入此通话。', nosr: '此浏览器不支持语音识别。请用 Chrome 或 Safari 打开，或输入文字。', perm: '麦克风被禁止，请在浏览器设置中允许。', tr: '翻译失败，显示原文', ear: '建议使用耳机。' },
    vi: { h: 'Lời mời gọi có phiên dịch', p: 'Mỗi người nói tiếng của mình. Không cần cài ứng dụng hay đăng ký.', l: 'Ngôn ngữ của tôi', go: 'Bắt đầu', n: 'Lời bạn nói được chuyển thành chữ và gửi cho người kia. Nhận dạng giọng nói dùng máy chủ của hãng trình duyệt, dịch dùng dịch vụ bên ngoài (MyMemory) và có thể được lưu ở đó. Đừng nói điều bí mật.', c: 'Đang kết nối…', w: 'Đang chờ người kia…', on: 'Đã kết nối · Mời bạn nói', off: 'Mất kết nối. Đang nối lại…', mic: 'Tắt mic', micx: 'Bật mic', snd: 'Tắt tiếng', sndx: 'Bật tiếng', end: 'Kết thúc', send: 'Gửi', ty: 'Nhập chữ', eh: 'Cuộc gọi đã kết thúc', ep: 'Trang này không lưu cuộc trò chuyện.', full: 'Đã có người khác tham gia cuộc gọi này.', nosr: 'Trình duyệt này không nhận dạng giọng nói. Hãy mở bằng Chrome hoặc Safari, hoặc nhập chữ.', perm: 'Micro bị chặn. Hãy cho phép trong cài đặt trình duyệt.', tr: 'Không dịch được, hiện nguyên văn', ear: 'Nên dùng tai nghe.' }
  };
  var room = (location.hash.match(/^#r=([A-Za-z0-9]{20,40})$/) || [])[1] || '', guest = !!room;
  var lang = 'ko-KR', peer = null, link = null, live = false, ended = false, started = false, micOn = true, sndOn = true, pass = keep('p.' + room) || rnd(), owner = '', retry = 0, n = 0;

  function keep(k, v) { try { if (v === undefined) return sessionStorage.getItem('ty.' + k) || ''; if (v) sessionStorage.setItem('ty.' + k, v); else sessionStorage.removeItem('ty.' + k); } catch (e) {} return ''; }
  if (guest) keep('p.' + room, pass);

  /* 카톡 안 브라우저는 마이크가 안 되는 일이 많아 폰 기본 브라우저로 넘긴다 */
  if (guest && /KAKAOTALK/i.test(navigator.userAgent)) location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href);

  function rnd() { var a = new Uint8Array(24), s = ''; crypto.getRandomValues(a); a.forEach(function (x) { s += 'abcdefghijkmnpqrstuvwxyz23456789'[x & 31]; }); return s; }
  function tx() { return T[lang.split('-')[0]] || T.en; }
  function show(id) { ['pHome', 'pInv', 'pGuest', 'pCall', 'pEnd'].forEach(function (p) { $(p).classList.toggle('on', p === id); }); }
  function fill(sel, cur) { LANG.forEach(function (l) { var o = document.createElement('option'); o.value = l[0]; o.textContent = l[1]; o.selected = l[0] === cur; sel.appendChild(o); }); }
  function guess() { var b = navigator.language || 'en'; if (/^zh/i.test(b)) return /tw|hk|hant/i.test(b) ? 'zh-TW' : 'zh-CN'; return (LANG.filter(function (l) { return l[0].split('-')[0] === b.split('-')[0]; })[0] || LANG[1])[0]; }
  function st(t, bad) { $('st').textContent = t; $('st').className = bad ? 'bad' : ''; }
  function note(t) { $('note').textContent = t || ''; }
  function paint() {
    var t = tx(); document.documentElement.lang = lang;
    $('gH').textContent = t.h; $('gP').textContent = t.p; $('gL').textContent = t.l; $('bJoin').textContent = t.go; $('gN').textContent = t.n;
    $('bMic').textContent = micOn ? t.mic : t.micx; $('bSnd').textContent = sndOn ? t.snd : t.sndx; $('bEnd').textContent = t.end; $('bSend').textContent = t.send; $('inp').placeholder = t.ty;
    $('bMic').style.display = SR ? '' : 'none';
  }

  /* ── 연결 ── */
  function opts() { return window.TY_PEER || {}; }
  function open() {
    if (ended) return;
    if (peer) { try { peer.destroy(); } catch (e) {} }
    var p = peer = guest ? new Peer(opts()) : new Peer(room, opts());
    p.on('open', function () { if (p !== peer) return; retry = 0; if (guest) dial(); });
    p.on('connection', function (c) {
      if (guest) { c.close(); return; }
      var k = c.metadata && c.metadata.k;
      c.on('open', function () {
        if (!k || (owner && owner !== k)) { c.send({ k: 'full' }); setTimeout(function () { c.close(); }, 500); return; }
        owner = k; keep('owner', k); use(c);
      });
    });
    p.on('disconnected', function () { if (p === peer && !ended && !p.destroyed) setTimeout(function () { if (p === peer && !p.destroyed) try { p.reconnect(); } catch (e) {} }, 1000); });
    p.on('error', function (e) {
      if (p !== peer || ended) return;
      if (e.type === 'peer-unavailable') { if (!live) { st(tx().w, true); setTimeout(dial, 2500); } return; }
      if (!live) again();
    });
  }
  function again() { if (ended) return; clearTimeout(again.t); again.t = setTimeout(function () { if (!live && !ended) open(); }, Math.min(8000, 1500 * ++retry)); }
  function dial() {
    if (!guest || live || ended || !peer || peer.destroyed) return;
    if (peer.disconnected) { again(); return; }
    var c = peer.connect(room, { reliable: true, metadata: { k: pass } });
    c.on('open', function () { use(c); });
    clearTimeout(dial.t); dial.t = setTimeout(function () { if (!live) { try { c.close(); } catch (e) {} dial(); } }, 12000);
  }
  function use(c) {
    if (link && link !== c) { var o = link; link = null; try { o.close(); } catch (e) {} }
    link = c; live = true; seen = Date.now(); clearTimeout(dial.t);
    if (!started) begin();
    st(tx().on); note(SR ? tx().ear : tx().nosr);
    c.on('data', function (m) { if (c === link) got(m); });
    c.on('close', function () { if (c === link) lost(); });
    listen();
  }
  function lost() { if (ended || !live) return; live = false; link = null; dropLive(); st(tx().off, true); quiet(); if (guest) dial(); }
  var seen = 0;
  setInterval(function () { if (!live) return; send({ k: 'hi' }); if (Date.now() - seen > 12000) { var o = link; lost(); try { o.close(); } catch (e) {} } }, 3000);
  function send(m) { try { if (live && link) { link.send(m); return true; } } catch (e) {} return false; }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible' || ended || !peer) return;
    awake(); if (live) listen(); else if (peer.destroyed || peer.disconnected) open(); else dial();
  });
  function begin() { started = true; show('pCall'); paint(); awake(); if (!SR) $('typ').classList.add('on'); }
  function awake() { try { if (started && navigator.wakeLock) navigator.wakeLock.request('screen').catch(function () {}); } catch (e) {} }

  /* ── 받은 말 ── */
  var liveEl = null, chain = Promise.resolve();
  function dropLive() { if (liveEl) { liveEl.remove(); liveEl = null; } }
  function bub(who, t) { var d = document.createElement('div'), a = document.createElement('div'); d.className = 'b ' + who; a.className = 't'; a.textContent = t; d.appendChild(a); $('log').appendChild(d); $('log').scrollTop = 1e9; return d; }
  function got(m) {
    seen = Date.now();
    if (!m || typeof m !== 'object') return;
    if (m.k === 'full') { finish(tx().full); return; }
    if (m.k === 'bye') { finish(); return; }
    var t = String(m.t || '').slice(0, 1500);
    if (m.k === 'part' && t) { if (!liveEl) { liveEl = bub('you', ''); liveEl.classList.add('live'); } liveEl.firstChild.textContent = t; $('log').scrollTop = 1e9; return; }
    if (m.k !== 'say' || !t || !LANG.some(function (l) { return l[0] === m.l; })) return;
    dropLive();
    var e = bub('you', t); e.classList.add('live');
    var p = translate(t, m.l, lang).catch(function () { return ''; });
    chain = chain.then(function () { return p; }).then(function (r) {
      e.classList.remove('live');
      var o = document.createElement('div'); o.className = 'o';
      if (r) { e.firstChild.textContent = r; o.textContent = r === t ? '' : t; say(r); } else o.textContent = tx().tr;
      if (o.textContent) e.appendChild(o); $('log').scrollTop = 1e9;
    });
  }

  /* ── 번역: 브라우저 안 번역이 있으면 그것, 없으면 지금 더통역 웹판과 같은 무료 서버 ── */
  var made = {};
  function code(l) { return l === 'zh-TW' ? 'zh-Hant' : l.split('-')[0]; }
  function translate(t, a, b) {
    if (a === b) return Promise.resolve(t);
    return inner(t, a, b).then(function (r) { return r || Promise.all(cut(t).map(function (x) { return web(x, a, b); })).then(function (v) { return v.join(' '); }); });
  }
  function inner(t, a, b) {
    if (!('Translator' in window)) return Promise.resolve('');
    var o = { sourceLanguage: code(a), targetLanguage: code(b) }, k = a + b;
    return Promise.resolve(window.Translator.availability(o)).then(function (s) { if (s !== 'available') return ''; made[k] = made[k] || window.Translator.create(o); return made[k].then(function (x) { return x.translate(t); }); }).catch(function () { return ''; });
  }
  function cut(t) { var out = [], b = ''; t.split(/(?<=[.!?。！？\s])/).forEach(function (w) { while (w.length > 150) { if (b) { out.push(b); b = ''; } out.push(w.slice(0, 150)); w = w.slice(150); } if ((b + w).length > 150) { out.push(b); b = ''; } b += w; }); if (b.trim()) out.push(b); return out; }
  function web(t, a, b) {
    var c = new AbortController(), q = function (l) { return /^zh/.test(l) ? l : l.split('-')[0]; }, tm = setTimeout(function () { c.abort(); }, 8000);
    return fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(t) + '&langpair=' + q(a) + '|' + q(b), { signal: c.signal }).then(function (r) { return r.json(); }).then(function (j) {
      clearTimeout(tm); var r = j.responseData && j.responseData.translatedText;
      if (+j.responseStatus !== 200 || !r || /MYMEMORY WARNING/i.test(r)) throw new Error('tr');
      var d = document.createElement('textarea'); d.innerHTML = r; return d.value;
    });
  }

  /* ── 읽어 주기: 읽는 동안에도 듣는다. 제가 읽은 말이 다시 들리면 버린다 ── */
  var said = [];
  function say(t) {
    if (!sndOn || !SS) return;
    var u = new SpeechSynthesisUtterance(t), it = { t: norm(t), end: Date.now() + 4000 + t.length * 350 };
    u.lang = lang; var v = SS.getVoices(), f = v.filter(function (x) { return x.lang.replace('_', '-') === lang; })[0] || v.filter(function (x) { return x.lang.split(/[-_]/)[0] === lang.split('-')[0]; })[0]; if (f) u.voice = f;
    said.push(it); if (said.length > 8) said.shift();
    u.onend = u.onerror = function () { it.done = true; if (it.end) it.end = Date.now() + 2000; };
    SS.speak(u);
  }
  function norm(t) { return String(t).toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''); }
  function pairs(s) { var o = []; for (var i = 0; i < s.length - 1; i++) o.push(s.slice(i, i + 2)); return o; }
  /* 방금 제가 읽은 말인가. 같은 말은 한 번만 버리고, 다 읽은 뒤에는 거의 똑같을 때만 버린다("저도 반갑습니다"를 지우지 않게) */
  function mine(t, fin) {
    var a = norm(t), now = Date.now();
    var hot = said.filter(function (x) { return x.end > now; });
    if (!a || !hot.length) return false;
    var all = hot.map(function (x) { return x.t; }).join(''), reading = hot.some(function (x) { return !x.done; }), yes;
    if (a.length < 3) yes = reading && all.indexOf(a) >= 0;
    else { var p = pairs(a); yes = p.filter(function (x) { return all.indexOf(x) >= 0; }).length / p.length > (reading ? 0.7 : 0.9); }
    if (yes && fin) hot.forEach(function (x) { if (a.length >= x.t.length * 0.7) x.end = 0; });
    return yes;
  }

  /* ── 듣기 ── */
  var rec = null, tm = 0, fails = 0;
  function quiet() { clearTimeout(tm); var r = rec; rec = null; if (r) { r.onend = r.onresult = r.onerror = null; try { r.abort(); } catch (e) {} } }
  function listen() {
    if (!SR || !micOn || !live || ended || rec) return;
    var r = rec = new SR(), last = '', still = 0;
    r.lang = lang; r.interimResults = true; r.continuous = false;
    r.onresult = function (e) {
      var t = '', fin = true; for (var i = 0; i < e.results.length; i++) { t += e.results[i][0].transcript; if (!e.results[i].isFinal) fin = false; }
      t = t.trim(); fails = 0; if (!t) return;
      if (fin) { last = ''; out(t); return; }
      last = t; clearTimeout(still); still = setTimeout(function () { try { r.stop(); } catch (x) {} }, 1800);
      if (!mine(t)) send({ k: 'part', t: t });
    };
    r.onerror = function (e) { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { micOn = false; note(tx().perm); $('typ').classList.add('on'); paint(); } else if (e.error !== 'no-speech' && e.error !== 'aborted') fails++; };
    r.onend = function () { clearTimeout(still); if (rec !== r) return; rec = null; if (last) out(last); tm = setTimeout(listen, Math.min(5000, 200 + fails * 800)); };
    try { r.start(); } catch (e) { rec = null; tm = setTimeout(listen, 800); }
  }
  function out(t) { if (mine(t, true)) return; put(t); }
  function put(t) { if (!send({ k: 'say', t: t, l: lang, n: ++n })) { note(tx().off); return false; } bub('me', t); note(''); return true; }

  /* ── 단추 ── */
  function unlock() { try { var u = new SpeechSynthesisUtterance(' '); u.volume = 0; SS.speak(u); } catch (e) {} }
  function url() { return location.origin + location.pathname + '#r=' + room; }
  $('bInvite').onclick = function () {
    lang = $('lHost').value; try { localStorage.setItem('ty.call.lang', lang); } catch (e) {}
    room = rnd(); owner = ''; keep('room', room); keep('owner', ''); keep('at', String(Date.now())); unlock(); invite();
  };
  function invite() {
    paint();
    var q = qrcode(0, 'M'); q.addData(url()); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    $('wait').textContent = '상대를 기다리는 중…'; show('pInv'); open();
  }
  function msg() { return '통역 통화 초대입니다. 누르고 자기 말로 말하면 됩니다.\nInterpreted call. Tap and speak your language.\n' + url(); }
  $('bSms').onclick = function () { location.href = 'sms:' + (/iPhone|iPad/.test(navigator.userAgent) ? '&' : '?') + 'body=' + encodeURIComponent(msg()); };
  $('bCopy').onclick = function () { navigator.clipboard.writeText(url()).then(function () { $('bCopy').textContent = '복사했습니다'; }, function () { window.prompt('링크', url()); }); };
  $('bShare').onclick = function () { if (navigator.share) navigator.share({ text: msg() }).catch(function () {}); else $('bCopy').click(); };
  $('lGuest').onchange = function () { lang = this.value; paint(); };
  $('bJoin').onclick = function () { lang = $('lGuest').value; unlock(); begin(); st(tx().c); open(); };
  $('bMic').onclick = function () { micOn = !micOn; if (micOn) listen(); else quiet(); note(''); paint(); };
  $('bSnd').onclick = function () { sndOn = !sndOn; if (!sndOn && SS) SS.cancel(); paint(); };
  $('bType').onclick = function () { $('typ').classList.toggle('on'); if ($('typ').classList.contains('on')) $('inp').focus(); };
  $('typ').onsubmit = function (e) { e.preventDefault(); var t = $('inp').value.trim().slice(0, 1500); if (t && put(t)) $('inp').value = ''; };
  $('bEnd').onclick = function () { send({ k: 'bye' }); setTimeout(function () { finish(); }, 150); };
  $('bAgain').onclick = function () { location.href = location.pathname; };
  function finish(why) { if (ended) return; ended = true; live = false; if (!guest) keep('room', ''); quiet(); if (SS) SS.cancel(); setTimeout(function () { try { peer.destroy(); } catch (e) {} }, 300); $('eH').textContent = why || tx().eh; $('eP').textContent = why ? '' : tx().ep; $('bAgain').style.display = guest ? 'none' : ''; $('log').textContent = ''; show('pEnd'); }

  if (guest) { lang = guess(); fill($('lGuest'), lang); paint(); show('pGuest'); }
  else { var s = ''; try { s = localStorage.getItem('ty.call.lang') || ''; } catch (e) {} fill($('lHost'), s || 'ko-KR'); lang = $('lHost').value;
    /* 문자 보내러 나간 사이 폰이 화면을 닫았어도 같은 링크로 이어 간다(30분) */
    if (keep('room') && Date.now() - keep('at') < 18e5) { room = keep('room'); owner = keep('owner'); invite(); } else { paint(); show('pHome'); } }
})();
