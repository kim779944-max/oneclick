/* 앱 첫 화면: 스위치 하나. app-langs.js, app-inject.js 다음에 실행된다.
   - 소리 나갈 곳은 자동: 이어폰이 있으면 상대 말→내 이어폰, 내 말→폰 스피커 / 없으면 둘 다 폰 스피커
   - 설정 → 고급의 [이어폰 나눠 끼기]를 켜면 양쪽 귀에 서로 다른 말(웹의 체험·결제 판단을 그대로 거친다)
   - 이어폰이 있으면 내가 말할 때 이어폰 마이크로 듣는다(나눠 끼기는 폰 마이크)
   - 평소에는 늘 상대 말을 듣고, 스위치를 한 번 누르면 내 말 한 마디를 듣고 저절로 돌아온다
   - 영화(PC·TV 소리를 폰 마이크로): 자막이 기본, [🎧 듣기]를 켜면 번역을 이어폰으로 읽어 준다
   실제로 어디로 낼지는 앱(RouteCore.plan 고정표)이 정한다. 나머지 기능은 설정 → 고급. */
(function () {
  var N = window.KTSNative;
  if (window.__ktsMain || !N || typeof N.routeSet !== 'function') return;
  window.__ktsMain = true;
  var $$ = function (id) { return document.getElementById(id); };
  var L = window.__ktsLangs, KEY = 'thetongyeok-test.sound', VKEY = 'thetongyeok-test.movievoice';
  var base = {};
  ['reflectAudio', 'capFill', 'setMode', 'setChannel', 'onFinal', 'translate', 'stopMovie'].forEach(function (k) { base[k] = window[k]; });
  base.speech = window.__ktsSpeech;

  var dev = { ear: false, ext: false, list: [] };
  var mode = 'normal';                 // normal | ear | split | caption | ext
  var manual = false;                  // 고급에서 직접 골랐음(이어폰을 꽂거나 빼면 자동으로 돌아간다)
  var left = true;                     // 나눠 끼기: 나는 왼쪽
  var halt = '';                       // 소리를 못 내는 이유
  var voice = false;                   // 영화: 번역을 이어폰으로 듣기
  try { left = JSON.parse(localStorage.getItem(KEY) || '{}').left !== false; voice = localStorage.getItem(VKEY) === '1'; } catch (e) {}
  function readDev() { try { dev = JSON.parse(N.routeDevices()); } catch (e) {} }
  function movie() { return state.mode === 'movie'; }

  /* ── 화면 만들기 ── */
  function el(tag, id, html) { var e = document.createElement(tag); if (id) e.id = id; if (html) e.innerHTML = html; return e; }
  function btn(html, fn, on) { var b = el('button', '', html); b.type = 'button'; b.className = 'kb' + (on ? ' on' : ''); b.onclick = fn; return b; }
  var css = el('style');
  css.textContent = '.tabs,.app>footer,#talk .topstrip,#talk .ttsbar,#talk .ctrl .row,#btnMic{display:none!important}'
    + '#talk{gap:8px}#talk .caplog,#talk .msg{min-height:0}'
    + '#kWay{display:flex;align-items:center;gap:6px;flex-shrink:0;min-height:36px;font-size:13px;font-weight:700;color:#C6D1E2}#kWay p{flex:1;min-width:0;margin:0;line-height:1.35;word-break:keep-all}#kWay p span{white-space:nowrap}#kWay .me{color:var(--orange2)}#kWay .you{color:#7FD9B3}'
    + '.kb{font-family:inherit;font-weight:800;font-size:13px;min-height:42px;padding:4px 12px;border-radius:12px;color:var(--text);background:var(--card2);border:1px solid var(--line)}.kb.on{border:2px solid var(--orange);color:var(--orange2);background:#231505}'
    + '#kWay .kb{min-height:34px;padding:2px 11px;font-size:12.5px}#kAsk:empty,#kMsg:empty{display:none}'
    + '#kAsk,#kMsg{flex-shrink:0;font-size:13px;line-height:1.5;border-radius:12px;padding:9px 11px;border:1px solid var(--orange);background:#0D1930}#kAsk .kb,#kMsg .kb{margin:7px 7px 0 0}'
    + '.app>#kAsk,.app>#kMsg{margin:0 16px 8px}'
    /* 스위치 */
    + '#kRow{display:flex;gap:8px;align-items:stretch}#kSw{position:relative;flex:1;min-width:0;height:56px;border:1px solid #2E4370;border-radius:18px;background:#0D1930;padding:0;font-family:inherit;color:#8FA0B8;overflow:hidden;touch-action:manipulation}'
    + '#kSw .th{position:absolute;top:4px;bottom:4px;left:4px;width:calc(50% - 6px);border-radius:14px;background:var(--green);transition:left .22s ease,background .22s ease}'
    + '#kSw.me .th{left:calc(50% + 2px);background:var(--orange)}'
    + '#kSw .h{position:absolute;top:0;bottom:0;width:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;font-size:15px;font-weight:800;line-height:1.2;padding:0 6px;white-space:nowrap}'
    + '#kSw .h i{display:none}#kSw .h small{font-size:11px;font-weight:700;opacity:.85}#kSw .g{left:0}#kSw .m{right:0}'
    + '#kSw .m{color:var(--orange2)}#kSw .g{color:#7FD9B3}#kSw.on:not(.me) .g,#kSw.me .m{color:#08121F}'
    + '#kSw.off .th,#kSw.off .h{display:none}#kSw .st{display:none}#kSw.off .st{display:flex;align-items:center;justify-content:center;height:100%;font-size:16px;font-weight:800;color:#1A0E00}#kSw.off{height:48px;border-radius:14px;background:var(--orange);border-color:var(--orange)}'
    + '#kSw.on .th{animation:kbeat 1.8s ease-in-out infinite}@keyframes kbeat{50%{opacity:.78}}'
    + '#talk .ctrl{padding:2px 0 10px;flex-shrink:0}#talk .status{min-height:0;font-size:13px}#talkStatus:empty,#movieStatus:empty,#engineTag:empty{display:none}#kEnd{flex:0 0 52px;padding:0;font-size:13px}#talk .caphead,#movie .ctrl .row,#movie .notice,#lineCount{display:none!important}#talk .caplog{border:0;background:none}#capBody{padding:4px 0 8px}'
    + '#kMovie{flex:0 0 auto;white-space:nowrap}#kVoice{width:100%;min-height:46px;font-size:14px;margin-bottom:8px}#kVoice small{display:block;font-size:11px;font-weight:700}'
    /* 번역 글자를 크게, 방금 한 말은 더 크게 */
    + '#capBody .bub{max-width:94%;padding:10px 13px 11px}#capBody .bub .bt{font-size:clamp(23px,5vw,34px);line-height:1.32}#capBody .bub:last-of-type .bt{font-size:clamp(30px,8.4vw,46px);line-height:1.25}#capBody .bub.long:last-of-type .bt{font-size:clamp(25px,6.6vw,38px)}'
    + '#capBody .bub .bo{font-size:14.5px}#capBody .bub .bw{font-size:12px}.capempty{font-size:15px!important;color:#8FA0B8!important}'
    + '#movie{--s:clamp(23px,min(7vw,4.6vh),34px)}.sizeup #movie,#movie.sizeup,#movie .sizeup{--s:clamp(27px,min(8.4vw,5.6vh),42px)}.sizedown #movie,#movie.sizedown,#movie .sizedown{--s:21px}#subNow{font-size:var(--s)!important;line-height:1.3!important}#subNow.long{font-size:calc(var(--s)*.8)!important}#stage{padding:10px 14px!important}#engineTag{position:static!important;align-self:flex-start;padding:2px 8px;flex-shrink:0;margin-bottom:auto}#kMv{display:flex;gap:8px;flex-wrap:wrap}#kMv button{flex:1 1 210px;width:auto;margin:0!important}#movie .stage{justify-content:flex-end}#hist{flex:0 1 auto;max-height:none!important;min-height:0;display:block!important;overflow-y:auto!important}#hist div{font-size:18px!important;line-height:1.4;color:#A9B7CC!important;padding:5px 0;word-break:keep-all}#hist div.x{font-size:13px!important;color:#C79A6B!important}#hist small,#kSt{font-size:12px;font-weight:700;color:#8FA0B8}#hist small{margin-left:7px;white-space:nowrap}.mute{color:#FFB070!important}#kSt{min-height:18px;margin-top:4px}#kLive{flex-shrink:0;margin-top:8px;padding-top:8px;border-top:1px solid var(--line);font-size:14px;line-height:1.4;color:#7FD9B3;min-height:48px;max-height:48px;overflow:hidden}#kLive:empty{display:none}#subNow{min-height:0!important;flex-shrink:0}#btnSub{height:48px;font-size:16px}'
    + '#kAdv{margin:14px 0;border-top:1px solid var(--line)}#kAdv summary{padding:14px 2px;font-size:14px;font-weight:800;color:#C6D1E2}'
    + '.kr{display:flex;flex-wrap:wrap;gap:7px}.kr .kb{flex:1 1 30%}';
  document.head.appendChild(css);

  var talk = $$('talk'), main = document.querySelector('main');
  var way = el('div', 'kWay'), ask = el('div', 'kAsk'), box = el('div', 'kMsg');
  talk.insertBefore(way, talk.firstChild);
  [ask, box].forEach(function (e) { main.parentNode.insertBefore(e, main); });      // 대화·영화 어느 화면에서도 보이게
  var sw = el('button', 'kSw', '<span class="th"></span><span class="h g"></span><span class="h m"></span><span class="st">통역 시작</span>');
  var row = el('div', 'kRow'); sw.type = 'button'; row.appendChild(sw); $$('btnMic').parentNode.insertBefore(row, $$('btnMic'));
  var end = btn('끝', function () { stopListening(); }); end.id = 'kEnd';
  end.setAttribute('aria-label', '통역 끝내기'); row.appendChild(end);
  var mv = btn('', function () { window.setMode(movie() ? 'talk' : 'movie'); }); mv.id = 'kMovie';
  $$('btnSettings').parentNode.insertBefore(mv, $$('btnSettings'));
  var vb = btn('', function () { setVoice(!voice); }); vb.id = 'kVoice';
  var mvRow = el('div', 'kMv'); $$('btnSub').parentNode.insertBefore(mvRow, $$('btnSub')); mvRow.appendChild(vb); mvRow.appendChild($$('btnSub'));
  Array.prototype.forEach.call(document.querySelectorAll('header *'), function (e) { if (!e.children.length && /^v\d/.test(e.textContent.trim())) e.style.display = 'none'; });   // 판 번호
  $$('engineTag').textContent = '';
  var stNow = el('div', 'kSt'), live = el('div', 'kLive');
  $$('stage').appendChild(stNow); $$('stage').appendChild(live);

  function msg(html) { box.innerHTML = html || ''; }

  /* ── 소리 나갈 곳 ── */
  function apply(m) {
    halt = ''; dropQ(); msg('');
    if (movie()) N.routeSet(voice && dev.ear ? 'ear' : '', left);      // 영화는 이어폰으로만(스피커로 내면 폰이 자기 소리를 다시 듣는다)
    else { mode = m; N.routeSet(m, left); }
    $$('capBody').classList.toggle('flip', mode === 'split' && !left); paint();
  }
  function goAuto() { manual = false; apply(dev.ear ? 'ear' : 'normal'); }
  function setShare(on) {
    if (!on) { goAuto(); return; }
    var a = splitAccess();
    if (!a.ok) { goAuto(); msg(splitLockMsg()); return; }
    manual = false; apply('split');
    if (a.why === 'new') { markTrial(); msg('<b>첫날 하루 모든 기능 무료 체험 시작</b> · 내일부터 ' + (a.price || '9,900원') + ' 한 번 결제'); }
  }
  function setLeft(l) { left = l; try { localStorage.setItem(KEY, JSON.stringify({ left: l })); } catch (e) {} apply(mode); }

  function paint() {
    var mine = { normal: '📱 폰 스피커', ear: '🎧 이어폰', split: '🎧 ' + (left ? '왼쪽' : '오른쪽') + ' 귀', caption: '💬 자막만', ext: '🔈 외부 스피커' }[mode];
    var your = mode === 'split' ? '🎧 ' + (left ? '오른쪽' : '왼쪽') + ' 귀' : '📱 폰 스피커';
    way.innerHTML = halt ? '<p>⛔ 소리 멈춤</p>' : '<p><span class="me">나 ' + mine + '</span> &nbsp;<span class="you">상대 ' + your + '</span></p>';
    if (dev.ear) {
      if (mode === 'split') { var s = btn('⇄', function () { setLeft(!left); }); s.id = 'kFlip'; s.setAttribute('aria-label', '반대로 바꾸기'); way.appendChild(s); }
    }
    var q = dev.list.filter(function (d) { return d.kind === 'ask'; })[0];
    ask.textContent = '';
    if (q) {
      var name = el('b'); name.textContent = q.label; ask.appendChild(name);
      ask.appendChild(document.createTextNode(' 은(는) 무엇인가요? 한 번만 묻습니다.')); ask.appendChild(el('br'));
      ask.appendChild(btn('🎧 이어폰', function () { N.routeKind(q.key, 'ear'); }));
      ask.appendChild(btn('🔈 스피커', function () { N.routeKind(q.key, 'ext'); }));
    }
    mv.textContent = movie() ? '← 대화' : '🎬 영화';
    var nm = langNm(state.my);
    vb.className = 'kb' + (voice ? ' on' : '');
    vb.innerHTML = '🎧 ' + nm + '로 듣기 ' + (voice ? '켜짐' : '꺼짐') + (voice && !dev.ear ? '<small>이어폰을 폰에 연결하면 소리가 납니다</small>' : '');
    paintSw(); paintAdv();
  }

  /* ── 영화: 토막 난 말을 한 문장으로 이어 번역하고, 모든 줄을 남긴다. 소리로 못 읽은 줄·못 알아들은 곳은 표시한다 ── */
  var rows = [], q3 = [], lastSay = 0, chain = Promise.resolve(), buf = '', bufT = null, MAXQ = 3;
  function dropQ() { q3.forEach(function (r) { if (r.st !== 'done') r.st = 'mute'; }); q3 = []; }
  function norm(w) { return w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''); }
  /* 끊은 자리에서 두 번 들린 낱말(셋까지)은 한 번만 */
  function join(a, b) {
    if (!a) return b;
    var x = a.split(/\s+/), y = b.split(/\s+/);
    for (var n = Math.min(3, x.length, y.length - 1); n > 0; n--) {
      var same = true;
      for (var i = 0; i < n; i++) if (norm(x[x.length - n + i]) !== norm(y[i])) same = false;
      if (same) return x.concat(y.slice(n)).join(' ');
    }
    return a + ' ' + b;
  }
  /* 짧은 대꾸는 앞뒤 없이 번역하면 엉뚱해진다 → 사전으로 */
  var SHORT = { 'no': '아니요.', 'yes': '네.', 'yeah': '네.', 'exactly': '맞아요.', 'very much': '아주 많이요.', 'of course': '물론이죠.', 'right': '맞아요.', 'thats right': '맞아요.',
    'sorry': '미안해요.', 'im sorry': '미안해요.', 'thank you': '고마워요.', 'thanks': '고마워요.', 'okay': '알겠어요.', 'ok': '알겠어요.', 'really': '정말요?', 'what': '뭐라고요?', 'why': '왜요?',
    'please': '부탁이에요.', 'hello': '안녕하세요.', 'hi': '안녕하세요.', 'good': '좋아요.', 'great': '좋아요.', 'sure': '그럼요.', 'absolutely': '물론이죠.', 'not at all': '전혀요.', 'i see': '그렇군요.', 'wait': '잠깐만요.' };
  function dict(t) {
    var k = t.toLowerCase().replace(/[^a-z ]/g, '').trim();
    return state.my === 'ko-KR' && /^en/.test(state.lang) && Object.prototype.hasOwnProperty.call(SHORT, k) ? SHORT[k] : '';
  }
  /* 앱이 직접 들을 때는 짧은 대사도 하나씩 온다 → 다음 대사와 묶어 번역한다 */
  function brief(t) { try { return N.ownEarOn() && t.split(/\s+/).length <= 3; } catch (e) { return false; } }
  function long(t) { return t.split(/\s+/).length >= 24 || t.length >= 150; }
  function flush() { clearTimeout(bufT); var t = buf; buf = ''; if (t) commit(t); }
  function hold(ms) { clearTimeout(bufT); bufT = setTimeout(flush, ms || 3500); }
  function heardMovie(type, text) {
    var t = String(text || '').trim();
    if (type === 'partial') { if (t) { showLive(join(buf, t)); if (buf) hold(); } return; }
    if (type === 'miss') { flush(); var l = rows[rows.length - 1]; if (l && !l.miss) { rows.push({ miss: true }); render(); } return; }
    if (!t) return;
    buf = join(buf, t);
    if (type === 'cut' && !long(buf)) { showLive(buf); hold(); }
    else if (brief(buf)) { showLive(buf); hold(1800); }
    else flush();
  }
  function showLive(t) { live.textContent = t ? '듣는 중 · ' + (t.length > 80 ? '…' + t.slice(-78) : t) : ''; }
  function commit(en) {
    var row = { en: en, ko: '', st: '' }, p = dict(en) ? Promise.resolve({ text: dict(en), engine: '내장 사전' }) : base.translate(en, 'en2ko');
    showLive(''); $$('hint').style.display = 'none';
    chain = chain.then(function () { return p; }).catch(function () { return {}; }).then(function (r) {
      row.ko = r && r.text || en;
      rows.push(row); if (rows.length > 80) rows.shift();
      $$('engineTag').textContent = r && r.engine ? '번역 · ' + (L && L.by ? L.by(r.engine) : r.engine) : '';
      if (r && r.text) { if ($$('movieStatus').textContent.indexOf('번역하지 못했습니다') >= 0) setStatus($$('movieStatus'), ''); movieSay(row); }
      render();
    });
  }
  var ST = { wait: '🔊 읽을 차례', now: '🔊 읽는 중', done: '✓ 들려줌', mute: '💬 밀려서 자막만' };
  function label(e, r) { e.textContent = ST[r.st] || ''; e.className = r.st === 'mute' ? 'mute' : ''; }
  function render() {
    var hist = $$('hist'), k = rows.length - 1;
    while (k >= 0 && rows[k].miss) k--;
    hist.textContent = '';
    rows.slice(0, Math.max(0, k)).forEach(function (r) {
      var d = el('div');
      if (r.miss) { d.className = 'x'; d.textContent = '⋯ 여기서 일부를 알아듣지 못했습니다'; }
      else {
        d.textContent = r.ko; var s = el('small'); label(s, r); if (s.textContent) d.appendChild(s);
        if (state.showOrig) { var o = el('small'); o.textContent = r.en; o.style.cssText = 'display:block;margin:0;white-space:normal'; d.appendChild(o); }
      }
      hist.appendChild(d);
    });
    var now = rows[k];
    $$('subNow').classList.remove('pending'); $$('subNow').textContent = now ? now.ko : ''; $$('subNow').classList.toggle('long', !!now && now.ko.length > 40);
    if (now) label(stNow, now); else stNow.textContent = '';
    if (rows.length - 1 > k && now) { stNow.textContent += (stNow.textContent ? ' · ' : '') + '⋯ 그 뒤 일부를 알아듣지 못했습니다'; }
    hist.scrollTop = hist.scrollHeight;
  }
  window.handleSubtitle = function (t) { heardMovie('final', t); return chain; };
  function setVoice(on) {
    voice = on; try { localStorage.setItem(VKEY, on ? '1' : '0'); } catch (e) {}
    readDev(); apply(mode);
    if (on && !dev.ear) msg('<b>이어폰을 폰에 연결해 주세요.</b> 연결하면 번역 소리가 이어폰으로 나옵니다. 지금은 자막만 나옵니다.');
  }
  function movieSay(r) {
    if (!movie() || !state.wantMovie || !voice || !dev.ear || halt) return;
    if (L && !L.canSpeak(state.my)) { setStatus($$('movieStatus'), '이 폰에 ' + langNm(state.my) + ' 음성이 없어 <b>자막으로만</b> 보여 드립니다.'); return; }
    if (Date.now() - lastSay > 40000) dropQ();
    if (q3.length >= MAXQ) { r.st = 'mute'; return; }      // 화면과 너무 벌어지지 않게
    r.st = q3.length ? 'wait' : 'now'; q3.push(r); lastSay = Date.now();
    N.routeSpeak(r.ko, state.my, true);
  }
  base.startMovie = window.startMovie;
  function cut(ms) { try { N.cutAfter(ms); } catch (e) {} }
  function own(on) { try { N.ownEar(on); } catch (e) {} }
  window.startMovie = function () { if (!payGate()) return; cut(9000); own(true); try { N.packRefresh(); } catch (e) {} base.startMovie(); setStatus($$('movieStatus'), ''); setStatus($$('talkStatus'), ''); };
  window.stopMovie = function () { cut(20000); flush(); showLive(''); base.stopMovie(); own(false); setStatus($$('movieStatus'), ''); if (movie()) apply(mode); };      // 읽던 소리도 멈춘다

  /* ── 스위치 ── */
  var WAIT = 8000, timer = null, ready = false;
  function talking() { return state.channel === 'me' && !movie(); }
  var earOn = false;                                  // 지금 내 말을 이어폰 마이크로 듣는 중
  function earMic(on) { if (on === earOn) return; earOn = on; try { N.earMic(on); } catch (e) { earOn = false; } }
  window.__ktsEarMicFail = function () {
    earOn = false; if (!talking()) return;
    ready = false; arm(); paintSw();
    setStatus($$('talkStatus'), '<i>이어폰 마이크를 쓸 수 없어</i> 이번에는 <b>폰 마이크</b>로 듣습니다. 폰에 대고 말하세요.');
  };
  function paintSw() {
    if (!wanted && talking()) { clearTimeout(timer); earMic(false); base.setChannel('guest'); setStatus($$('talkStatus'), ''); }   // 끝냈으면 처음 상태로
    var me = talking();
    sw.className = !wanted ? 'off' : me ? 'on me' : 'on';
    sw.querySelector('.g').innerHTML = '<i>👂</i>' + (me ? '상대 말 듣기' : '상대 말 듣는 중') + '<small>' + langNm(state.lang) + '</small>';
    sw.querySelector('.m').innerHTML = '<i>🎙</i>' + (me ? (!ready ? '잠깐만요…' : earOn ? '이어폰에 말하세요' : '지금 말하세요') : '내가 말하기') + '<small>' + (me ? langNm(state.my) : '한 번 누르고 말하기') + '</small>';
    sw.setAttribute('aria-label', !wanted ? '통역 시작' : me ? '내 말 듣는 중, 누르면 취소' : '상대 말 듣는 중, 누르면 내가 말하기');
    end.style.display = wanted ? '' : 'none';
  }
  function arm() {
    clearTimeout(timer);
    timer = setTimeout(function () {
      if (!talking()) return;
      if (capLiveEl) { capLiveEl.remove(); capLiveEl = null; }
      hearYou();
      setStatus($$('talkStatus'), '말이 없어 다시 <b>상대 말</b>을 듣습니다.');
    }, WAIT);
  }
  function hearYou() { clearTimeout(timer); earMic(false); setChannel('guest'); if (wanted) restartWithLang(); }
  function hearMe() {
    if (!halt) N.routeSet(mode, left);                // 읽던 소리가 있으면 끊고 바로 내 말을 듣는다
    ready = false; earMic(mode === 'ear' && dev.ear); setChannel('me'); restartWithLang(); arm(); paintSw();
  }
  sw.onclick = function () {
    if (!wanted) { setChannel('guest'); startListening(); if (wanted) setStatus($$('talkStatus'), ''); paintSw(); }
    else if (talking()) hearYou();
    else hearMe();
  };
  window.setChannel = function (ch) { base.setChannel(ch); setStatus($$('talkStatus'), ''); paintSw(); };
  $$('meCard').onclick = function () { if (wanted && !talking()) hearMe(); };
  $$('guestCard').onclick = function () { if (talking()) hearYou(); };
  window.__ktsSpeech = function (type, text) {
    if (type === 'ready') {
      if (wanted && talking() && !ready) { ready = true; try { N.tick(); } catch (e) {} arm(); paintSw(); }
      return;
    }
    if (movie() && (type === 'partial' || type === 'final' || type === 'cut' || type === 'miss')) { lastVoice = Date.now(); heardMovie(type, text); return; }
    if (type === 'miss') return;
    if (type === 'cut') type = 'final';
    if (type === 'partial' && talking()) arm();
    return base.speech(type, text);
  };
  window.onFinal = function (text) {
    var mine = talking() && String(text || '').trim();
    var p = base.onFinal(text);                       // 어느 쪽 말인지는 여기서 이미 정해졌다
    if (mine) hearYou();
    return p;
  };
  new MutationObserver(paintSw).observe($$('btnMic'), { attributes: true, attributeFilter: ['class'] });

  /* ── 대화 읽어 주기 ── */
  var dup = null;
  window.speakText = function (text, lang, side) {
    if (!text) return false;
    var isIn = side !== 'out', why = '';
    if (dup && dup.t === text && dup.i === isIn) { dup = null; return true; }
    if (movie()) return true;                         // 영화로 넘어간 뒤 늦게 온 대화 번역
    if (mode === 'split' && !halt && !splitAccess().ok) { goAuto(); msg(splitLockMsg()); }
    if (halt) why = '<i>소리 멈춤</i> · ' + halt;
    else if (isIn && mode === 'caption') why = '상대 말 번역은 <b>자막으로만</b> 보여 드립니다.';
    else if (L && !L.canSpeak(lang)) why = '이 폰에 ' + langNm(lang) + ' 음성이 없어 <b>자막으로만</b> 보여 드립니다.';
    if (why) setTimeout(function () { setStatus($$('talkStatus'), why); }, 0);
    else N.routeSpeak(text, lang, isIn);
    return true;
  };
  /* 번역이 나오는 순서대로 빠짐없이 읽는다(말이 겹쳐 웹이 건너뛰는 문장도) */
  window.capFill = function (e, tr) {
    base.capFill(e, tr);
    if (!tr || !e || !e._row) return;
    e.classList.toggle('long', tr.length > 22); $$('capBody').scrollTop = $$('capBody').scrollHeight;
    var isIn = e._row.who === 'guest', to = e._row.to;
    e.onclick = function () { window.speakText(tr, to, isIn ? 'in' : 'out'); };   // 자막을 누르면 다시 읽기
    if (!state.ttsAuto) return;
    window.speakText(tr, to, isIn ? 'in' : 'out');
    dup = { t: tr, i: isIn };
    setTimeout(function () { dup = null; }, 0);
  };

  /* ── 앱이 알려 주는 것 ── */
  var SINK = { ear: '이어폰', ext: '외부 스피커', spk: '폰 스피커' };
  window.__ktsRoute = function (json) {
    var e = JSON.parse(json);
    if (!e.test && (e.type === 'played' || e.type === 'skip') && q3.length) {
      q3.shift().st = e.type === 'played' ? 'done' : 'mute'; if (q3[0]) q3[0].st = 'now'; lastSay = Date.now(); if (movie()) render();
    }
    if (e.type === 'halt') {
      // 연결이 끊긴 것이면 저절로 폰 스피커로 바꾼다
      if (e.why === 'lost' || e.why === 'nodev') { setTimeout(function () { readDev(); goAuto(); }, 350); return; }
      halt = '이 휴대폰이 ' + SINK[e.sink] + '(으)로 소리를 보내지 못했습니다';
      msg('<b>소리를 멈췄습니다.</b> ' + halt + '. 자막은 계속 나옵니다.<br>'); box.appendChild(btn('다시 소리 내기', function () { readDev(); goAuto(); }));
      paint();
    } else if (e.type === 'skip') setStatus($$(movie() ? 'movieStatus' : 'talkStatus'), '이 문장은 음성을 만들지 못해 <b>자막으로만</b> 보여 드립니다.');
    else if (e.type === 'testfail') testNote('소리를 내지 못했습니다(' + SINK[e.sink] + ')');
    else if (e.test && e.type === 'played') testNote((e['in'] ? '나: ' : '상대: ') + e.where + (e.pan < 0 ? ' 왼쪽' : e.pan > 0 ? ' 오른쪽' : '') + '에서 나왔습니다');
  };
  window.__ktsDevices = function (json) {
    var had = dev.ear, ext = dev.ext;
    dev = JSON.parse(json);
    if (dev.ear !== had || (mode === 'ext' && ext && !dev.ext)) goAuto(); else paint();
  };
  window.__ktsMicRefused = function () {
    if (movie()) window.stopMovie(); else stopListening();
    msg('<b>듣기를 멈췄습니다.</b> 이어폰에 달린 마이크가 폰 마이크를 대신하려고 해서 껐습니다. 마이크 없는 이어폰이나 블루투스 이어폰을 써 주세요.');
  };
  window.reflectAudio = function () { base.reflectAudio(); $$('capBody').classList.toggle('flip', mode === 'split' && !left); paint(); };
  window.setMode = function (m) { clearTimeout(timer); earMic(false); base.setMode(m); readDev(); goAuto(); if (m === 'talk') setChannel('guest'); };
  base.ui = window.applyLangUI;
  window.applyLangUI = function () { base.ui(); paint(); };

  /* ── 설정: 자주 쓰는 것만 위에, 나머지는 고급 ── */
  var panel = document.querySelector('#sheet .panel'), adv = el('details', 'kAdv', '<summary>고급 설정</summary>');
  $$('segAudio').closest('.field').style.display = 'none';
  document.querySelector('.segnote').closest('.field').style.display = 'none';
  function field(title) { var f = el('div', '', '<label>' + title + '</label><div class="kr"></div>'); f.className = 'field'; f.row = f.querySelector('.kr'); return f; }
  var fView = field('대화 보기'), fRec = field('대화 기록'), fText = field('글자'), fOut = field('소리 나가는 곳 직접 고르기'), fRead = field('번역 음성'), fDev = field('연결된 소리 기기');
  var note = el('small'); fOut.appendChild(note);
  function testNote(t) { note.textContent = t; }
  Array.prototype.slice.call(panel.querySelectorAll('.field')).forEach(function (f) { adv.appendChild(f); });
  adv.appendChild(panel.querySelector('.fine'));
  [fOut, fRead, fDev].reverse().forEach(function (f) { adv.insertBefore(f, adv.children[1]); });
  [fView, fRec, fText, adv].forEach(function (f) { panel.insertBefore(f, $$('sheetSave')); });
  ['capCopy', 'capSave', 'capClear'].forEach(function (id) { $$(id).className = 'kb'; fRec.row.appendChild($$(id)); });
  ['btnSize', 'btnOrig2'].forEach(function (id) { $$(id).classList.add('kb'); fText.row.appendChild($$(id)); });
  $$('btnSize').textContent = '영화 자막 크기';
  $$('btnSize').addEventListener('click', function () { $$('btnSize').textContent = '영화 자막 크기: ' + (state.size === 'large' ? '크게' : state.size === 'small' ? '작게' : '보통'); });

  var HI = { ko: '번역 소리입니다', en: 'This is the translated voice', ja: '翻訳の音声です', zh: '这是翻译的声音', vi: 'Đây là giọng dịch', th: 'นี่คือเสียงแปล', es: 'Esta es la voz traducida' };
  function hi(c) { return L && L.hello(c) || HI[String(c).split('-')[0]] || HI.en; }
  function fill(f, list) { f.row.textContent = ''; list.forEach(function (b) { f.row.appendChild(b); }); }
  function paintAdv() {
    fill(fView, [['💬 대화 자막', true], ['🔠 큰 글씨', false]].map(function (v) {
      return btn(v[0], function () { state.capView = v[1]; reflectView(); save(); paint(); }, state.capView === v[1]);
    }));
    fOut.style.display = movie() ? 'none' : '';
    var out = [btn('자동 (권장)', goAuto, !manual && mode !== 'split'), btn('폰 스피커만', function () { apply('normal'); manual = true; paint(); }, manual && mode === 'normal'),
      btn('나는 자막만', function () { apply('caption'); manual = true; paint(); }, mode === 'caption')];
    if (dev.ext) out.push(btn('나는 외부 스피커', function () { apply('ext'); manual = true; paint(); }, mode === 'ext'));
    if (dev.ear) { var h = btn('이어폰 나눠 끼기', function () { setShare(mode !== 'split'); }, mode === 'split'); h.id = 'kShare'; h.setAttribute('aria-pressed', mode === 'split'); out.push(h); }
    out.push(btn('🔊 소리 시험', function () { testNote('시험 중…'); N.routeTest(mode, left, hi(state.my), state.my, hi(state.lang), state.lang); }));
    fill(fOut, out);
    fill(fRead, [btn('저절로 읽기', function () { state.ttsAuto = true; save(); paint(); }, state.ttsAuto), btn('읽지 않기', function () { state.ttsAuto = false; save(); paint(); }, !state.ttsAuto)]);
    fDev.style.display = dev.list.length ? '' : 'none';
    var ds = [];
    dev.list.forEach(function (d) {
      [['ear', '이어폰'], ['ext', '스피커']].forEach(function (k) {
        var b = btn('', function () { N.routeKind(d.key, k[0]); }, d.kind === k[0]); b.textContent = d.label + ' = ' + k[1]; ds.push(b);
      });
    });
    fill(fDev, ds);
  }

  /* ── 시작 ── */
  state.audioMode = 'normal';
  state.auto = state.autoTalk = false; reflectAuto();   // 듣는 차례는 스위치로 바꾼다
  try { if (localStorage.getItem('thetongyeok-test.ui') !== '2') { localStorage.setItem('thetongyeok-test.ui', '2'); state.capView = true; reflectView(); save(); } } catch (e) {}
  $$('capEmpty').innerHTML = '<b>[통역 시작]</b>을 누르고 대화하세요.<br>내가 말할 때만 한 번 누릅니다.';
  $$('subNow').textContent = '';
  $$('hint').innerHTML = '<b>영화 언어를 위에서 고르세요</b>소리는 PC·TV 스피커로 틀고<br>폰을 가까이 두세요.';
  setStatus($$('talkStatus'), ''); setStatus($$('movieStatus'), '');
  readDev(); goAuto();
})();
