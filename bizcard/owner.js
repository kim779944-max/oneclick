/* 사장님 전용 연결 (2026-12-23) — 자동매물장에서 [컨택]한 물건을 내 전자명함 매물장에 함께 보여 준다.
   · 자동매물장에 번호로 로그인한 기기(kts_master_tok)에서만 움직인다. 다른 분 기기에서는 아무 일도 하지 않는다.
   · 손님용으로 드리는 전자명함(/namecard/)에는 이 파일을 싣지 않는다.
   · 넘어오는 것: 제목·동까지의 주소·종류·면적·가격·용도. 번지, 준 사람, 전화번호, 받은 원문, AI 점수, 관계도는 넘기지 않는다.
   · 별표(명함 썸네일)는 자동매물장에 저장해 폰과 PC가 같다. */
(function (g) {
  'use strict';
  if (/^#\/g\//.test(location.hash || '')) return;
  var tok = ''; try { tok = localStorage.getItem('kts_master_tok') || ''; } catch (e) { }
  if (!tok) return;
  var API = /(^|\.)autooneclick\.com$|github\.io$/.test(location.hostname) ? 'https://oneclick-4ex.pages.dev/api/listing2' : '/api/listing2';
  var PRE = 'l2-', seen = {}, last = 0, busy = false, lineText = '';
  function post(b) { return fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-kts-master': tok }, body: JSON.stringify(b) }).then(function (r) { return r.json(); }); }
  function state() { return g.KTS_APP && g.KTS_APP.state; }
  function disk(items) { try { localStorage.setItem('kts_bc_items', JSON.stringify(items)); } catch (e) { say('폰 저장 공간이 가득 찼어요'); } }
  function repaint() { if (/^#\/(card|list)?$/.test(location.hash || '#/card')) g.dispatchEvent(new Event('hashchange')); }
  function say(t) { lineText = t; line(); }
  function line() {
    var v = document.querySelector('#v-list .page-h'); if (!v || !lineText) return;
    var p = document.getElementById('ownLine'); if (!p) { p = document.createElement('p'); p.id = 'ownLine'; p.className = 'tiny'; p.style.cssText = 'margin:0 0 10px;text-align:left'; v.after(p); }
    if (p.textContent !== lineText) p.textContent = lineText;
  }
  function plate(region, kind) {
    var c = document.createElement('canvas'); c.width = 480; c.height = 340; var x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 480, 340);
    gr.addColorStop(0, '#16294a'); gr.addColorStop(1, '#0b1526'); x.fillStyle = gr; x.fillRect(0, 0, 480, 340); x.textAlign = 'center';
    [[region, 160, 46, '#fff'], [kind, 222, 38, '#ffa347']].forEach(function (a) { var s = a[2]; do { x.font = '800 ' + s + 'px "Noto Sans KR","Malgun Gothic",sans-serif'; s -= 2; } while (x.measureText(a[0]).width > 330 && s > 16); x.fillStyle = a[3]; x.fillText(a[0], 240, a[1]); });
    return c.toDataURL('image/jpeg', 0.85);
  }
  function convert(l, names, old) {
    var C = g.KTS_CARD, clean = function (t) { return C.scrub(t, false, names); }, p = {};
    try { p = KTS_PARSE.parse([C.maskAddr(l.addr) || l.region, l.type || l.kind, (l.deal || '') + ' ' + (l.price || ''), l.area, String(l.features || l.info || '').replace(/(?:급\s*[!！]*\s*)?입금\s*가?\s*[:：]?\s*((?:평당\s*)?(?:[\d,.]+\s*억(?:\s*[\d,.]+\s*(?:천\s*만|백\s*만|천|만)?)?|[\d,.]+\s*(?:천\s*만|만)|\d{1,3}(?:,\d{3}){2,}|\d{7,}))(?:\s*원)?(?:\s*이상)?(?!\s*(?:%|프로|퍼센트))/g,' ')].filter(Boolean).join('\n')) || {}; } catch (e) { }
    var addr = C.maskAddr(l.addr) || clean(l.region || ''), kind = l.type || l.kind || p.kind || '매물', last = addr.split(' ').pop() || '';
    var pl = (old && old.plateKey === last + kind && old.plate) || plate(last || kind, last ? kind : '');
    var own = ((old && old.photos) || []).filter(function (x) { return x && x !== (old && old.plate); });
    return Object.assign({}, old || {}, {
      id: PRE + l._id, hid: 1, createdAt: l.contactAt || l.createdAt || Date.now(), starred: !!l.star, demo: 0, title: clean(l.title || ''), addr: addr, kind: kind,
      areaM2: p.areaM2 || null, areaP: p.areaP || null, landM2: p.landM2 || null, buildM2: p.buildM2 || null, price: p.price || null, dealType: p.dealType || '매매',
      deposit: p.deposit || null, monthly: p.monthly || null, loan: p.loan || null, noLoan: C.noLoan(l), zone: l.zone || p.zone || '', tags: (p.tags || []).map(clean).filter(Boolean), priceMode: /교환/.test(l.deal || '') ? 'exchange' : 'sale', exchange: /교환/.test(l.deal || '') ? p.price || null : null,
      raw: '', sender: '', phone: '', note: '', lat: null, lon: null, pnu: '', gb: { st: 'OK', char: {}, use: [], bld: { items: [] } }, gbSt: 'ok', plate: pl, plateKey: last + kind, photos: own.length ? own : [pl]
    });
  }
  function apply(data) {
    var S = state(); if (!S) return;
    var names = (data.people || []).map(function (p) { return p && p.name; }).filter(function (n) { return n && n.length > 1; });
    var mine = (data.listings || []).filter(function (l) { return l.contact && (l.status || '유효') === '유효'; });
    var cur = S.items || [], by = {}; cur.forEach(function (x) { by[x.id] = x; });
    var kept = mine.filter(function (l) { return l.bc && by[l.bc]; });   /* 이 기기에서 직접 넣어 둔 원래 물건 — 사진·대장이 그대로 있으니 겹쳐 만들지 않는다 */
    var next = mine.filter(function (l) { return kept.indexOf(l) < 0; }).map(function (l) { return convert(l, names, by[PRE + l._id]); });
    var all = next.concat(cur.filter(function (x) { return String(x.id).indexOf(PRE) !== 0; }));
    seen = {}; next.forEach(function (x) { seen[x.id] = x.starred; }); kept.forEach(function (l) { seen[l.bc] = !!by[l.bc].starred; });
    var changed = JSON.stringify(all) !== JSON.stringify(cur);
    S.items = all; if (changed) { disk(all); repaint(); }
    say('자동매물장과 이어져 있어요 · 내 명함 물건 ' + mine.length + '건');
  }
  function sync(force) {
    if (busy || (!force && Date.now() - last < 15000)) return; busy = true; last = Date.now();
    post({ mode: 'load' }).then(function (j) {
      if (j && j.ok) { if (!diff()) apply(j.data || {}); return; }   /* 방금 누른 것을 아직 못 적었으면 덮지 않는다 */
      say(j && j.code === 'bad_token' ? '자동매물장 로그인이 끝났어요. 자동매물장에서 번호를 다시 넣으면 이어져요' : '자동매물장 자료를 못 받았어요');
    }).catch(function () { say('자동매물장 자료를 못 받았어요. 인터넷을 확인해 주세요'); }).then(function () { busy = false; });
  }
  /* 매물장에서 누른 별표·버리기를 자동매물장에 적는다. 그사이 다른 기기가 고쳤으면 새로 받아 다시 적는다 */
  function push(ch, n) {
    return post({ mode: 'load' }).then(function (j) {
      if (!j || !j.ok || !j.data) throw j;
      var hit = 0; j.data.listings.forEach(function (l) { var c = ch[PRE + l._id] || (l.bc && ch[l.bc]); if (c) { Object.assign(l, c); hit = 1; } });
      return hit ? post({ mode: 'save', baseRev: j.rev, data: j.data }) : { ok: true };
    }).then(function (r) { if (r && r.ok) return; if (r && r.code === 'stale' && n > 0) return push(ch, n - 1); throw r; });
  }
  function diff() { var S = state(), by = {}; ((S && S.items) || []).forEach(function (x) { by[x.id] = x; }); return Object.keys(seen).some(function (id) { return !by[id] || !!by[id].starred !== seen[id]; }); }
  function check() {
    var S = state(); if (!S) return; if (busy) { if (diff()) setTimeout(check, 700); return; } var by = {}, ch = {}, any = 0; (S.items || []).forEach(function (x) { by[x.id] = x; });
    Object.keys(seen).forEach(function (id) { var x = by[id]; if (!x) { ch[id] = { contact: false, star: false }; any = 1; } else if (!!x.starred !== seen[id]) { ch[id] = { star: !!x.starred }; any = 1; } });
    if (!any) return; busy = true;
    var before = seen; seen = {}; Object.keys(before).forEach(function (id) { if (by[id]) seen[id] = !!by[id].starred; });
    push(ch, 3).catch(function () { seen = before; say('방금 누른 것을 자동매물장에 못 적었어요. 잠시 뒤 다시 눌러 주세요'); }).then(function () { busy = false; });
  }
  document.addEventListener('click', function () { setTimeout(check, 400); }, true);   /* 별표 단추가 누름을 막아도 받게 먼저 듣는다 */
  new MutationObserver(line).observe(document.getElementById('v-list'), { childList: true });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) sync(); });
  var s = document.createElement('script'); s.src = '/listing2/v2/card.js?v=20261224n'; s.onload = function () { sync(true); }; document.head.appendChild(s);
})(window);
