/* 통화 녹취록 — 화면 (114 · 2026-12-26 시야). 녹음·글은 이 기기(IndexedDB)에만 저장한다. */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); }, SR = 16000, CRM = 'kts_crm_v1', notes = [], stop = false, busy = false, queue = [], player = null, preview = null;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  function toast(t) { var e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { e.hidden = true; }, 4000); }
  /* ---- 저장소 ---- */
  var dbp = new Promise(function (ok, no) { var r = indexedDB.open('kts_callnote', 1); r.onupgradeneeded = function () { r.result.createObjectStore('notes', { keyPath: 'id' }); r.result.createObjectStore('audio'); r.result.createObjectStore('kv'); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); }; });
  function idb(st, mode, fn) { return dbp.then(function (d) { return new Promise(function (ok, no) { var t = d.transaction(st, mode), q = fn(t.objectStore(st)); t.oncomplete = function () { ok(q && q.result); }; t.onerror = t.onabort = function () { no(t.error); }; }); }); }
  var put = function (n) { return idb('notes', 'readwrite', function (s) { return s.put(n); }).catch(function () { toast('저장 공간이 모자랍니다. 오래된 통화를 지워 주세요.'); }); };
  var getA = function (id) { return idb('audio', 'readonly', function (s) { return s.get(id); }); };
  var kv = function (k, v) { return v === undefined ? idb('kv', 'readonly', function (s) { return s.get(k); }) : idb('kv', 'readwrite', function (s) { return s.put(v, k); }); };
  function crm() { try { var d = JSON.parse(localStorage.getItem(CRM) || 'null'); return d && Array.isArray(d.customers) ? d : null; } catch (e) { return null; } }
  function who(n) { var d = crm(), c = d && d.customers.filter(function (x) { return x.id === n.cust; })[0]; return (c && c.name) || n.name || n.phone || '모르는 번호'; }
  /* 손님관리 기록에 요약 붙이기 — 같은 통화는 한 줄만 두고 고친다 */
  function attach(n, cid) {
    var d = crm(); if (!d) return false; var c = d.customers.filter(function (x) { return x.id === cid; })[0]; if (!c) return false;
    if (n.cust && n.cust !== cid) d.customers.forEach(function (x) { if (x.id === n.cust && x.log) x.log = x.log.filter(function (l) { return l.callId !== n.id; }); });
    c.log = c.log || []; var row = { at: new Date(n.at).toISOString(), ch: '통화', text: CN.sumText(n.sum), callId: n.id }, i = c.log.findIndex(function (l) { return l.callId === n.id; });
    if (i < 0) c.log.push(row); else c.log[i] = row; c.updatedAt = new Date().toISOString();
    try { localStorage.setItem(CRM, JSON.stringify(d)); } catch (e) { toast('손님관리 저장 공간이 가득 찼습니다.'); return false; }
    n.cust = cid; if (!n.phone && c.phone) n.phone = CN.phoneFmt(c.phone); return true;
  }
  /* ---- 말 → 글 일꾼 ---- */
  var W = null, wait = {}, loaded = '';
  function worker() {
    if (W) return W; W = new Worker('worker.js?v=20261226c', { type: 'module' });
    W.onmessage = function (e) { var m = e.data; if (m.type === 'load') { prog(m.got / m.all, '알아듣는 파일 받는 중 ' + Math.round(m.got / 1e6) + ' / ' + Math.round(m.all / 1e6) + 'MB (처음 한 번만)'); return; } var k = m.type === 'ready' || m.during === 'load' ? 'load' : 'run', w = wait[k]; delete wait[k]; if (w) m.type === 'error' ? w[1](new Error(m.message)) : w[0](m); };
    W.onerror = function () { Object.keys(wait).forEach(function (k) { wait[k][1](new Error('worker')); }); wait = {}; W = null; loaded = ''; };
    return W;
  }
  function ask(k, msg, tr) { return new Promise(function (ok, no) { wait[k] = [ok, no]; worker().postMessage(msg, tr || []); }); }
  function prog(r, t) { $('#jobB').style.width = Math.max(0, Math.min(100, r * 100 || 0)) + '%'; if (t) $('#jobS').textContent = t; }
  function decode(blob) { return blob.arrayBuffer().then(function (b) { return new OfflineAudioContext(1, SR, SR).decodeAudioData(b); }).then(function (a) { var l = a.getChannelData(0); if (a.numberOfChannels < 2) return l; var r = a.getChannelData(1), o = new Float32Array(l.length); for (var i = 0; i < l.length; i++) o[i] = (l[i] + r[i]) / 2; return o; }); }
  function add(files) {
    var c = 0, p = Promise.resolve();
    files.forEach(function (f) {
      var key = f.name + '|' + f.size; if (notes.some(function (n) { return n.key === key; })) { c++; return; }
      var i = f.demo ? { name: '예시 (척척이와 팔아오)', phone: '', at: Date.now() } : CN.parseName(f.name, f.lastModified), n = { id: 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), key: key, name: i.name, phone: i.phone, at: i.at, dur: 0, segs: [], next: 0, state: 'wait', sum: null, cust: '' };
      p = p.then(function () { return idb('audio', 'readwrite', function (s) { return s.put(f.blob || f, n.id); }); }).then(function () { notes.push(n); queue.push(n.id); return put(n); }).catch(function () { toast('녹음을 저장할 자리가 모자랍니다.'); });
    });
    if (c) toast('이미 있는 녹음 ' + c + '개는 뺐습니다.');
    return p.then(function () { draw(); work(); });
  }
  async function work() {
    if (busy || !queue.length) return; busy = true; stop = false; $('#job').hidden = false; var lock = null;
    try { lock = await navigator.wakeLock.request('screen'); } catch (e) { }
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () { });
    while (queue.length && !stop) { var n = notes.filter(function (x) { return x.id === queue[0]; })[0]; if (n) await one(n); queue.shift(); }
    if (stop) queue = []; busy = false; $('#job').hidden = true; if (lock) lock.release().catch(function () { }); draw();
  }
  async function one(n) {
    var kind = $('#kind').value, pcm; $('#jobT').textContent = who(n) + ' 통화를 글로 바꾸는 중' + (queue.length > 1 ? ' (남은 ' + queue.length + '개)' : ''); prog(0, '녹음 여는 중');
    n.state = 'work'; n.why = '';
    try { pcm = await decode(await getA(n.id)); } catch (e) { n.state = 'bad'; n.why = '이 녹음 형식은 열 수 없습니다. m4a·mp3·wav로 바꿔서 넣어 주세요.'; await put(n); draw(); return; }
    n.dur = pcm.length / SR;
    try { if (loaded !== kind) { await ask('load', { type: 'load', kind: kind }); loaded = kind; } }
    catch (e) { loaded = ''; n.state = 'stop'; n.why = '알아듣는 파일을 못 받았습니다. 인터넷을 확인하고 [이어서 바꾸기]를 눌러 주세요.'; await put(n); toast(n.why); draw(); stop = true; return; }
    var cs = CN.cuts(pcm, SR); if (n.cutv !== 2) { n.cutv = 2; n.next = 0; n.segs = []; } var t0 = Date.now(), did = 0, fails = 0;
    for (var i = n.next; i < cs.length; i++) {
      if (stop) { n.state = 'stop'; n.why = '멈춘 통화입니다.'; await put(n); draw(); return; }
      var a = cs[i][0], b = cs[i][1], left = did ? (Date.now() - t0) / did * (cs.length - i) / 1000 : 0;
      prog(i / cs.length, CN.clock(a / SR) + ' / ' + CN.clock(n.dur) + (left ? ' · 남은 시간 약 ' + (left < 60 ? Math.ceil(left) + '초' : Math.ceil(left / 60) + '분') : ''));
      {
        try { var r = await ask('run', { type: 'run', n: i, at: a / SR, pcm: pcm.slice(a, b) }); n.segs = n.segs.concat(CN.clean(r.segs)); }
        catch (e) {
          if (!fails++) { try { if (W) W.terminate(); W = null; await ask('load', { type: 'load', kind: kind, noGpu: true }); i--; continue; } catch (x) { } }
          n.segs.push({ t: a / SR, x: '(이 자리는 글로 못 바꿨습니다. 시간을 눌러 들어 보세요)', miss: 1 }); fails = 0;
        }
      }
      did++; n.next = i + 1; await put(n); if (openId() === n.id) showNote(n);
    }
    /* 글을 끝까지 다 받은 다음에 요약한다 */
    n.state = 'done'; n.why = ''; n.sum = CN.summarize(n.segs);
    var d = crm(), c = d && CN.findCustomer(d.customers, n.name, n.phone); if (c && !n.cust) attach(n, c.id); else if (n.cust) attach(n, n.cust);
    prog(1); await put(n); draw(); if (openId() === n.id) showNote(n); toast(who(n) + ' 통화 정리 끝' + (n.cust ? ' · 손님관리에도 붙였습니다' : ''));
  }
  /* ---- 목록 ---- */
  function hi(t, q) { t = esc(t); String(q || '').split(/\s+/).filter(function (w) { return w.length > 1; }).forEach(function (w) { t = t.split(esc(w)).join('<mark>' + esc(w) + '</mark>'); }); return t; }
  function draw() {
    var q = $('#q').value.trim(), a = CN.search(notes, q).slice().sort(function (x, y) { return y.at - x.at; });
    $('#list').innerHTML = a.length ? a.slice(0, 200).map(function (n) {
      var m = n.state === 'done' ? CN.sumText(n.sum) : n.why || (n.state === 'wait' ? '차례를 기다리는 중' : '글로 바꾸는 중');
      if (q && n.state === 'done') { var w = q.split(/\s+/), h = n.segs.filter(function (s) { return w.some(function (k) { return s.x.indexOf(k) >= 0; }); }).slice(0, 2); if (h.length) m = h.map(function (s) { return CN.clock(s.t) + ' ' + s.x; }).join('\n'); }
      return '<button class="item" data-id="' + n.id + '"><b>' + esc(who(n)) + '</b>' + (n.cust ? '<span class="tag">손님관리</span>' : '') + '<div class="d">' + CN.when(n.at) + (n.dur ? ' · ' + CN.clock(n.dur) : '') + (n.phone ? ' · ' + esc(n.phone) : '') + '</div><div class="m">' + hi(m.length > 220 ? m.slice(0, 218) + '…' : m, q) + '</div></button>';
    }).join('') : '<p class="s" style="text-align:center;padding:20px 0">' + (q ? '찾는 통화가 없습니다.' : '아직 통화가 없습니다. 녹음을 고르거나 예시를 눌러 보세요.') + '</p>';
  }
  /* ---- 한 통화 ---- */
  var openId = function () { var m = location.hash.match(/^#n=(\w+)/); return m ? m[1] : ''; };
  var find = function (id) { return notes.filter(function (n) { return n.id === id; })[0]; };
  var WHO = { '': '누구?', me: '나', you: '상대' };
  function sumHtml(n) {
    if (n.state !== 'done') return '<p class="s">' + esc(n.why || '글을 끝까지 받은 다음 요약합니다.') + '</p>' + (n.state === 'stop' ? '<button class="pri" data-a="resume">이어서 바꾸기</button>' : '');
    var h = n.sum.head ? '<p><b>' + esc(n.sum.head) + '</b></p>' : '', any = false;
    CN.TITLE.forEach(function (k) { var a = n.sum[k[0]] || []; if (!a.length) return; any = true; h += '<h3>' + k[1] + '</h3><ul>' + a.map(function (x) { return '<li>' + esc(x.x) + (x.t >= 0 ? ' <button class="t" data-t="' + x.t + '" aria-label="' + CN.clock(x.t) + '부터 듣기">▶ ' + CN.clock(x.t) + '</button>' : '') + '</li>'; }).join('') + '</ul>'; });
    return (any || n.sum.head ? h : '<p>눈에 띄는 조건·금액·약속이 없는 통화입니다.</p>') + '<p class="s">' + (n.sum.by === 'ai' ? 'AI가 통화 글을 보고 쓴 요약입니다. 원문과 맞춰 보세요.' : '통화에 나온 말을 그대로 골라 온 것입니다.') + '</p>';
  }
  function showNote(n) {
    var d = crm(), cs = (d && d.customers) || [], ph = CN.digits(n.phone).slice(-8), old = notes.filter(function (x) { return x.id !== n.id && ((n.cust && x.cust === n.cust) || (ph.length === 8 && CN.digits(x.phone).slice(-8) === ph)); }).sort(function (a, b) { return b.at - a.at; });
    $('#note').innerHTML = '<div class="card"><b style="font-size:19px">' + esc(who(n)) + '</b><p class="s" style="margin:2px 0 0">' + CN.when(n.at) + (n.dur ? ' · ' + CN.clock(n.dur) : '') + (n.phone ? ' · ' + esc(n.phone) : '') + '</p><audio id="au" controls preload="none"></audio></div>'
      + '<div class="card sum"><h2>요약</h2><div id="sum">' + sumHtml(n) + '</div>' + (n.state === 'done' ? '<div class="row" style="margin-top:10px"><button data-a="resum">글 고친 뒤 다시 요약</button><button data-a="ai">AI로 다시 요약</button></div><p class="s">AI 요약을 누르면 번호를 가린 통화 글이 AI 서버로 갑니다. 녹음은 보내지 않습니다.</p>' : '') + '</div>'
      + '<div class="card"><h2>누구 통화인가요?</h2><select id="cust" aria-label="손님 고르기"><option value="">손님관리에 안 붙임</option>' + cs.map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === n.cust ? ' selected' : '') + '>' + esc((c.name || '이름 없음') + ' ' + (c.phone || '')) + '</option>'; }).join('') + '</select>'
      + '<div class="row" style="margin-top:8px"><input id="nm" type="text" value="' + esc(n.name) + '" placeholder="이름" aria-label="이름" style="flex:1 1 130px;width:auto"><input id="ph" type="text" inputmode="tel" value="' + esc(n.phone) + '" placeholder="전화번호" aria-label="전화번호" style="flex:1 1 150px;width:auto"></div><div class="row" style="margin-top:8px"><button data-a="who">이름·번호 저장</button>' + (n.cust || n.state !== 'done' ? '' : '<button data-a="newc">새 손님으로 넣기</button>') + '</div></div>'
      + (old.length ? '<div class="card"><h2>이 사람과 한 다른 통화 ' + old.length + '건</h2>' + old.slice(0, 10).map(function (o) { return '<button class="item" data-id="' + o.id + '"><div class="d">' + CN.when(o.at) + '</div><div class="m">' + esc(CN.sumText(o.sum).slice(0, 160)) + '</div></button>'; }).join('') + '</div>' : '')
      + '<div class="card"><h2>녹취록 전체</h2><p class="s" style="margin:0 0 8px">시간을 누르면 거기부터 들립니다. [누구?]를 누르면 나·상대로 바뀝니다. 글은 눌러서 고칠 수 있습니다.</p>' + (n.segs.length ? n.segs.map(function (s, i) { return '<div class="ln"><button class="t" data-t="' + s.t + '" aria-label="' + CN.clock(s.t) + '부터 듣기">' + CN.clock(s.t) + '</button><button class="w ' + (s.w || '') + '" data-w="' + i + '">' + WHO[s.w || ''] + '</button><div class="x' + (s.miss ? ' miss' : '') + '" contenteditable="' + (n.state === 'done') + '" spellcheck="false" data-x="' + i + '" role="textbox" aria-label="' + CN.clock(s.t) + ' 글">' + esc(s.x) + '</div></div>'; }).join('') : '<p class="s">' + (n.state === 'done' ? '들리는 말이 없습니다.' : '아직 바뀐 글이 없습니다.') + '</p>') + '</div>'
      + '<div class="row">' + (n.segs.length ? '<button class="pri" data-a="pv">크게 보고 저장하기</button><button data-a="copy">글 복사</button>' : '') + '<button data-a="del">이 통화 지우기</button></div>';
    if (player) URL.revokeObjectURL(player); player = null;
    getA(n.id).then(function (b) { var au = $('#au'); if (!au) return; if (b) { player = URL.createObjectURL(b); au.src = player; } else au.hidden = true; });
  }
  function full(n) { return '녹취록\n' + who(n) + ' · ' + CN.when(n.at) + ' · ' + CN.clock(n.dur) + '\n\n' + CN.sumText(n.sum) + '\n\n' + n.segs.map(function (s) { return '[' + CN.clock(s.t) + '] ' + (s.w ? WHO[s.w] + ': ' : '') + s.x; }).join('\n'); }
  $('#note').addEventListener('click', async function (e) {
    var b = e.target.closest('button'), n = find(openId()); if (!b || !n) return;
    if (b.dataset.t) { var au = $('#au'); if (au.src) { au.currentTime = +b.dataset.t; au.play().catch(function () { toast('이 녹음은 여기서 재생할 수 없습니다.'); }); } else toast('녹음 파일이 없습니다(글만 가져온 통화).'); return; }
    if (b.dataset.w) { var s = n.segs[+b.dataset.w]; s.w = { '': 'me', me: 'you', you: '' }[s.w || '']; b.className = 'w ' + s.w; b.textContent = WHO[s.w]; put(n); return; }
    if (b.dataset.id) { location.hash = 'n=' + b.dataset.id; return; }
    var a = b.dataset.a;
    if (a === 'resume') { if (queue.indexOf(n.id) < 0) queue.push(n.id); location.hash = ''; work(); }
    if (a === 'resum') { n.sum = CN.summarize(n.segs); if (n.cust) attach(n, n.cust); await put(n); $('#sum').innerHTML = sumHtml(n); toast('다시 요약했습니다.'); }
    if (a === 'ai') {
      b.disabled = true; b.textContent = 'AI가 읽는 중…'; var txt = n.segs.map(function (s) { return (s.w ? WHO[s.w] + ': ' : '') + s.x; }).join('\n');
      try { var base = /pages\.dev$/.test(location.hostname) ? '' : 'https://oneclick-4ex.pages.dev', r = await (await fetch(base + '/api/call-note', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: CN.mask(txt) }) })).json(); if (!r.ok) throw new Error(r.code); n.sum = CN.grounded(r.sum, txt); if (n.cust) attach(n, n.cust); await put(n); $('#sum').innerHTML = sumHtml(n); toast('AI 요약으로 바꿨습니다.'); }
      catch (x) { toast(x.message === 'too_long' ? '통화가 너무 길어 AI 요약을 못 합니다. 지금 요약을 그대로 둡니다.' : x.message === 'quota' || x.message === 'rate' ? '오늘 AI 사용량이 다 찼습니다. 지금 요약을 그대로 둡니다.' : 'AI 요약을 못 했습니다. 지금 요약을 그대로 둡니다.'); }
      b.disabled = false; b.textContent = 'AI로 다시 요약';
    }
    if (a === 'who') { n.name = $('#nm').value.trim().slice(0, 40); n.phone = CN.digits($('#ph').value) ? CN.phoneFmt($('#ph').value) : ''; var d = crm(), c = d && !n.cust && CN.findCustomer(d.customers, n.name, n.phone); if (c && n.state === 'done') attach(n, c.id); await put(n); showNote(n); toast('저장했습니다.'); }
    if (a === 'newc') {
      var nm = $('#nm').value.trim(), ph = $('#ph').value.trim(); if (!nm && !ph) { toast('이름이나 번호를 먼저 적어 주세요.'); $('#nm').focus(); return; }
      var db = crm() || { ver: 1, customers: [], vendors: [], properties: [], calls: [], field: [], seq: 1 }, now = new Date().toISOString(); db.seq = (db.seq || 1) + 1; var id = 'c' + Date.now().toString(36) + db.seq.toString(36);
      db.customers.push({ id: id, name: nm, phone: CN.digits(ph) ? CN.phoneFmt(ph) : '', kind: '매수', region: '', type: '', budget: 0, area: '', memo: CN.sumText(n.sum).slice(0, 120), raw: '', log: [], picks: [], createdAt: now, updatedAt: now });
      try { localStorage.setItem(CRM, JSON.stringify(db)); } catch (x) { toast('손님관리 저장 공간이 가득 찼습니다.'); return; }
      n.name = nm; if (CN.digits(ph)) n.phone = CN.phoneFmt(ph); attach(n, id); await put(n); showNote(n); toast('손님관리에 새 손님으로 넣었습니다.');
    }
    if (a === 'copy') { try { await navigator.clipboard.writeText(full(n)); toast('글을 복사했습니다.'); } catch (x) { toast('복사가 막혀 있습니다. 크게 보기에서 저장해 주세요.'); } }
    if (a === 'pv') location.hash = 'n=' + n.id + '&p';
    if (a === 'del') { if (b.dataset.sure) { if (queue[0] === n.id && busy) { toast('글로 바꾸는 중입니다. 먼저 멈춰 주세요.'); return; } await idb('audio', 'readwrite', function (s) { return s.delete(n.id); }); await idb('notes', 'readwrite', function (s) { return s.delete(n.id); }); notes = notes.filter(function (x) { return x !== n; }); queue = queue.filter(function (q) { return q !== n.id; }); location.hash = ''; toast('지웠습니다. 손님관리에 붙은 요약은 남아 있습니다.'); } else { b.dataset.sure = 1; b.textContent = '정말 지울까요? 녹음도 지워집니다'; } }
  });
  $('#note').addEventListener('change', async function (e) { var n = find(openId()); if (e.target.id !== 'cust' || !n) return; var v = e.target.value; if (v) { if (n.state !== 'done') n.cust = v; else if (attach(n, v)) toast('그 손님 기록에 요약을 붙였습니다.'); } else if (n.cust) { var d = crm(); d.customers.forEach(function (x) { if (x.id === n.cust && x.log) x.log = x.log.filter(function (l) { return l.callId !== n.id; }); }); localStorage.setItem(CRM, JSON.stringify(d)); n.cust = ''; toast('손님 기록에서 뺐습니다.'); } await put(n); showNote(n); });
  $('#note').addEventListener('focusout', function (e) { var n = find(openId()), i = e.target.dataset && e.target.dataset.x; if (!n || i === undefined) return; var t = e.target.textContent.replace(/\s+/g, ' ').trim(); if (t && t !== n.segs[+i].x) { n.segs[+i].x = t; delete n.segs[+i].miss; e.target.classList.remove('miss'); put(n); } });
  $('#note').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.dataset.x !== undefined) { e.preventDefault(); e.target.blur(); } });
  /* ---- 종이(녹취록) — 미리보기와 저장본이 같은 그림 ---- */
  function pages(n) {
    var P = [], g, y, Wd = 1240, H = 1754, L = 110, R = Wd - 110, F = '"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
    function page() { var c = document.createElement('canvas'); c.width = Wd; c.height = H; g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, Wd, H); g.fillStyle = '#111'; g.textBaseline = 'top'; P.push(c); y = 100; }
    function wrap(t, w) { var o = [], l = ''; String(t).split(/(\s+)/).forEach(function (k) { if (g.measureText(l + k).width <= w) { l += k; return; } if (l.trim()) { o.push(l.trim()); l = ''; } k = k.trim(); while (g.measureText(k).width > w) { var j = k.length; while (g.measureText(k.slice(0, j)).width > w) j--; o.push(k.slice(0, j)); k = k.slice(j); } l = k; }); if (l.trim()) o.push(l.trim()); return o; }
    function text(t, x, size, bold, lead) { g.font = (bold ? '700 ' : '400 ') + size + 'px ' + F; wrap(t, R - x).forEach(function (l) { if (y + size * 1.5 > H - 130) { page(); g.font = (bold ? '700 ' : '400 ') + size + 'px ' + F; } if (lead) { lead(); lead = null; } g.fillText(l, x, y); y += size * 1.55; }); }
    page(); g.font = '700 52px ' + F; g.textAlign = 'center'; g.fillText('녹 취 록', Wd / 2, y); g.textAlign = 'left'; y += 100;
    [['통화 상대', who(n) + (n.phone && who(n) !== n.phone ? ' (' + n.phone + ')' : '')], ['통화한 때', CN.when(n.at)], ['통화 길이', CN.clock(n.dur)]].forEach(function (r) { g.fillStyle = '#eef1f6'; g.fillRect(L, y, 200, 52); g.strokeStyle = '#98a2b3'; g.strokeRect(L, y, R - L, 52); g.strokeRect(L, y, 200, 52); g.fillStyle = '#111'; g.font = '700 25px ' + F; g.fillText(r[0], L + 16, y + 12); g.font = '400 25px ' + F; g.fillText(r[1], L + 216, y + 12, R - L - 232); y += 52; });
    y += 34; text('요약', L, 30, true); y += 4;
    if (n.sum) CN.sumText(n.sum).split('\n').forEach(function (t) { text(t, L, 25); }); else text('아직 요약 전입니다.', L, 25);
    y += 26; text('통화 내용', L, 30, true); y += 6;
    n.segs.forEach(function (s) { text(s.x, L + 210, 25, false, function () { g.fillStyle = '#555'; g.fillText(CN.clock(s.t), L, y); g.fillStyle = '#111'; if (s.w) g.fillText(WHO[s.w], L + 125, y); }); y += 8; });
    P.forEach(function (c, i) { var k = c.getContext('2d'); k.fillStyle = '#555'; k.textBaseline = 'top'; k.font = '400 20px ' + F; k.fillText('기계가 받아쓴 내용 확인용입니다. 틀린 글자가 있을 수 있으며 속기사가 만든 공식 녹취록이 아닙니다.', L, H - 82, R - L - 90); k.textAlign = 'right'; k.fillText((i + 1) + ' / ' + P.length, R, H - 82); });
    return P;
  }
  function showPv(n) {
    var P = pages(n), z = 0, el = document.createElement('div'), d = new Date(n.at), nm = '통화녹취록_' + (who(n).replace(/[^가-힣A-Za-z0-9]+/g, '') || '통화') + '_' + d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2);
    el.className = 'pv'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '녹취록 미리보기');
    el.innerHTML = '<div class="top"><button data-p="b">← 뒤로</button><button data-p="-" aria-label="작게">−</button><button data-p="+" aria-label="크게">+</button><button data-p="f">맞춤</button><button class="pri" data-p="pdf">PDF</button><button data-p="png">이미지</button><button data-p="txt">글 파일</button></div><div class="box"></div>';
    var box = el.querySelector('.box'); P.forEach(function (c) { box.appendChild(c); }); document.body.appendChild(el); preview = el; document.body.style.overflow = 'hidden';
    var fit = function () { return Math.min(1, (box.clientWidth - 24) / 1240); }, size = function () { P.forEach(function (c) { c.style.width = Math.round(1240 * z) + 'px'; }); }; z = fit(); size(); el.querySelector('button').focus();
    function save(b, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000); }
    el.addEventListener('click', async function (e) {
      var k = e.target.dataset.p; if (!k) return; if (k === 'b') history.back(); if (k === '-') { z = Math.max(0.15, z / 1.25); size(); } if (k === '+') { z = Math.min(2, z * 1.25); size(); } if (k === 'f') { z = fit(); size(); }
      if (k === 'txt') save(new Blob(['\ufeff' + full(n).replace(/\n/g, '\r\n')], { type: 'text/plain;charset=utf-8' }), nm + '.txt');
      if (k === 'png') for (var i = 0; i < P.length; i++) { save(await new Promise(function (ok) { P[i].toBlob(ok, 'image/png'); }), nm + (P.length > 1 ? '_' + (i + 1) : '') + '.png'); await new Promise(function (ok) { setTimeout(ok, 350); }); }
      if (k === 'pdf') try { if (!window.jspdf) await new Promise(function (ok, no) { var s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); var pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true }); P.forEach(function (c, i) { if (i) pdf.addPage(); pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297); }); save(pdf.output('blob'), nm + '.pdf'); } catch (x) { toast('PDF를 못 만들었습니다. [이미지]나 [글 파일]로 저장해 주세요.'); }
    });
  }
  /* ---- 화면 옮기기 ---- */
  function route() {
    var n = find(openId()), pv = /&p$/.test(location.hash); if (preview) { preview.remove(); preview = null; document.body.style.overflow = ''; if (n && !pv) return; }
    $('#home').hidden = !!n; $('#note').hidden = !n; $('#back').hidden = !n; if (n) { showNote(n); if (pv) showPv(n); } else { $('#note').innerHTML = ''; draw(); } if (!pv) scrollTo(0, 0);
  }
  addEventListener('hashchange', route);
  $('#back').onclick = function () { location.hash = ''; };
  $('#list').addEventListener('click', function (e) { var b = e.target.closest('[data-id]'); if (b) location.hash = 'n=' + b.dataset.id; });
  $('#q').oninput = draw; $('#jobX').onclick = function () { stop = true; $('#jobS').textContent = '지금 바꾸던 자리까지만 하고 멈춥니다.'; };
  $('#pick').onchange = function (e) { var f = [].slice.call(e.target.files); e.target.value = ''; add(f); };
  $('#demo').onclick = async function () { try { var b = await (await fetch('sample.m4a')).blob(); add([{ name: '예시.m4a', size: b.size, blob: b, demo: 1 }]); } catch (e) { toast('예시를 못 불러왔습니다.'); } };
  try { $('#kind').value = localStorage.getItem('kts_callnote_kind') || 'good'; } catch (e) { } $('#kind').onchange = function () { try { localStorage.setItem('kts_callnote_kind', this.value); } catch (e) { } };
  $('#exp').onclick = function () { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'kts_callnote', ver: 1, notes: notes })], { type: 'application/json' })); a.download = '통화녹취록_백업_' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '.json'; a.click(); };
  $('#imp').onchange = async function (e) { try { var d = JSON.parse(await e.target.files[0].text()), c = 0; if (d.app !== 'kts_callnote' || !Array.isArray(d.notes)) throw 0; for (var x of d.notes) { if (!/^\w+$/.test(x.id) || find(x.id) || !Array.isArray(x.segs)) continue; var n = { id: x.id, key: String(x.key), name: String(x.name || ''), phone: String(x.phone || ''), at: +x.at || Date.now(), dur: +x.dur || 0, segs: x.segs.map(function (s) { return { t: +s.t || 0, x: String(s.x), w: /^(me|you)$/.test(s.w) ? s.w : '' }; }), next: 0, state: 'done', why: '', cust: String(x.cust || '') }; n.sum = x.sum && x.sum.by === 'ai' ? CN.grounded({ head: x.sum.head, want: (x.sum.want || []).map(function (s) { return s.x; }), money: (x.sum.money || []).map(function (s) { return s.x; }), todo: (x.sum.todo || []).map(function (s) { return s.x; }) }, n.segs.map(function (s) { return s.x; }).join(' ')) : CN.summarize(n.segs); notes.push(n); await put(n); c++; } draw(); toast(c + '건을 가져왔습니다.'); } catch (x) { toast('통화 녹취록 백업 파일이 아닙니다.'); } e.target.value = ''; };
  /* 통화 폴더 — 한 번 연결해 두면 새 녹음만 보여 준다. 손님관리에 있는 사람만 미리 골라 둔다 */
  var OK = /\.(m4a|mp3|wav|amr|3gp|3ga|ogg|aac)$/i, cand = [];
  async function scan(h) {
    cand = []; for await (var x of h.values()) if (x.kind === 'file' && OK.test(x.name)) cand.push(x);
    var d = crm(), fs = []; for (var c of cand) { var f = await c.getFile(); if (!notes.some(function (n) { return n.key === f.name + '|' + f.size; })) { var i = CN.parseName(f.name, f.lastModified); fs.push({ f: f, i: i, c: d && CN.findCustomer(d.customers, i.name, i.phone) }); } }
    fs.sort(function (a, b) { return b.i.at - a.i.at; }); cand = fs.slice(0, 40);
    $('#cand').innerHTML = cand.length ? '<h2 style="margin-top:14px">새 녹음 ' + fs.length + '개</h2>' + cand.map(function (o, i) { return '<label class="pick"><input type="checkbox" data-c="' + i + '"' + (o.c ? ' checked' : '') + '><span><b>' + esc((o.c && o.c.name) || o.i.name || o.i.phone || o.f.name) + '</b>' + (o.c ? '<span class="tag">손님</span>' : '') + '<br><span class="s">' + CN.when(o.i.at) + '</span></span></label>'; }).join('') + '<button class="pri" id="go">고른 녹음 글로 바꾸기</button><p class="s">손님관리에 있는 사람만 미리 골라 두었습니다. 가족 전화는 그대로 두면 됩니다.</p>' : '<p class="s">새 녹음이 없습니다.</p>';
  }
  if (window.showDirectoryPicker) {
    $('#dir').hidden = false; kv('dir').then(function (h) { if (h) $('#dir').textContent = '새 녹음 찾기'; });
    $('#dir').onclick = async function () { try { var h = await kv('dir'); if (h && (await h.requestPermission({ mode: 'read' })) !== 'granted') h = null; if (!h) { h = await showDirectoryPicker({ id: 'ktscall', mode: 'read' }); await kv('dir', h); $('#dir').textContent = '새 녹음 찾기'; } await scan(h); } catch (e) { if (e.name !== 'AbortError') toast('폴더를 못 열었습니다. [녹음 고르기]로 넣어 주세요.'); } };
    $('#cand').addEventListener('click', function (e) { if (e.target.id !== 'go') return; var f = [].slice.call(document.querySelectorAll('[data-c]:checked')).map(function (x) { return cand[+x.dataset.c].f; }); if (!f.length) { toast('바꿀 녹음을 골라 주세요.'); return; } $('#cand').innerHTML = ''; add(f); });
  }
  async function shared() { if (!/share=/.test(location.search)) return; var bad = /share=fail/.test(location.search); history.replaceState(null, '', location.pathname); if (bad) { toast('공유한 녹음을 못 받았습니다. [녹음 고르기]로 넣어 주세요.'); return; } var c = await caches.open('kts-callnote-share'), fs = []; for (var k of await c.keys()) { var r = await c.match(k), b = await r.blob(); fs.push(new File([b], decodeURIComponent(r.headers.get('X-Name') || '통화 녹음.m4a'), { type: b.type, lastModified: +r.headers.get('X-Time') || Date.now() })); await c.delete(k); } if (fs.length) add(fs); }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/callnote/sw.js', { scope: '/callnote/' }).catch(function () { });
  idb('notes', 'readonly', function (s) { return s.getAll(); }).then(function (a) { notes = a || []; notes.forEach(function (n) { if (n.state === 'work' || n.state === 'wait') { n.state = 'stop'; n.why = '아직 다 안 바뀐 통화입니다. 눌러서 이어서 바꿔 주세요.'; } }); route(); shared(); }).catch(function () { toast('이 브라우저에서는 저장을 할 수 없습니다. 크롬에서 열어 주세요.'); draw(); });
})();
