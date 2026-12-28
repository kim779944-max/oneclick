/* 사장님 전용 연결 (2026-12-23) — 자동매물장에서 [컨택]한 물건을 내 전자명함 매물장에 함께 보여 준다.
   · 자동매물장에 번호로 로그인한 기기(kts_master_tok)에서만 움직인다. 다른 분 기기에서는 아무 일도 하지 않는다.
   · 손님용으로 드리는 전자명함(/namecard/)에는 이 파일을 싣지 않는다.
   · 넘어오는 것: 제목·동까지의 주소·종류·면적·가격·용도. 번지, 준 사람, 전화번호, 받은 원문, AI 점수, 관계도는 넘기지 않는다.
   · 별표(명함 썸네일)는 자동매물장에 저장해 폰과 PC가 같다.
   · 065(2026-12-25) 서버 한 벌: 목록은 서버(/api/listing2)의 [내 명함] 물건 그대로다. 이 기기에서 새로 넣은 물건은 서버에 올린 뒤 그 물건으로 바뀐다.
     사진·대장·메모처럼 서버에 칸이 없는 것은 이 기기의 같은 물건에 그대로 남긴다. 목록에 못 넣는 원본은 지우지 않고 kts_bc_up 에 보관한다. */
(function (g) {
  'use strict';
  if (/^#\/g\//.test(location.hash || '')) return;
  var tok = ''; try { tok = localStorage.getItem('kts_master_tok') || ''; } catch (e) { }
  if (!tok) return;
  var API = /(^|\.)autooneclick\.com$|github\.io$/.test(location.hostname) ? 'https://oneclick-4ex.pages.dev/api/listing2' : '/api/listing2';
  var PRE = 'l2-', KEEP = 'kts_bc_up', REV = 'kts_bc_rev', seen = {}, base = {}, last = 0, busy = false, lineText = '', touched = Date.now(), later = 0, wrote = { rev: 0, at: 0 };
  var FLOOR = /(?:급\s*[!！]*\s*)?입금\s*가?\s*[:：]?\s*((?:평당\s*)?(?:[\d,.]+\s*억(?:\s*[\d,.]+\s*(?:천\s*만|백\s*만|천|만)?)?|[\d,.]+\s*(?:천\s*만|만)|\d{1,3}(?:,\d{3}){2,}|\d{7,}))(?:\s*원)?(?:\s*이상)?(?!\s*(?:%|프로|퍼센트))/g;
  function get(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function put(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function mineId(id) { return String(id).indexOf(PRE) === 0; }
  var keep = get(KEEP, []) || [];   /* 목록 밖에 보관하는 이 기기 원본. gone: 자동매물장에서 뺀 물건 — 다시 올리지 않는다 */
  function stash(list, gone) {   /* 하나라도 못 적으면 false — 부른 쪽은 원본을 지우지 않는다 */
    list = list.filter(function (x) { return x && x.id && !x.demo; }); if (!list.length) return true;
    var n = keep.filter(function (k) { return !list.some(function (x) { return x.id === k.id; }); }).concat(list.map(function (x) { if (gone) x.gone = 1; return x; }));
    if (!put(KEEP, n)) { say('폰 저장 공간이 가득 찼어요'); return false; }
    keep = n; return true;
  }
  function post(b) { return fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-kts-master': tok }, body: JSON.stringify(b) }).then(function (r) { return r.json(); }); }
  function state() { return g.KTS_APP && g.KTS_APP.state; }
  function disk(items) { if (put('kts_bc_items', items)) return true; say('폰 저장 공간이 가득 찼어요'); return false; }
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
    try { p = KTS_PARSE.parse([C.maskAddr(l.addr) || l.region, l.type || l.kind, (l.deal || '') + ' ' + (l.price || ''), l.area, String(l.features || l.info || '').replace(FLOOR, ' ')].filter(Boolean).join('\n')) || {}; } catch (e) { }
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
  /* 이 기기 물건 → 자동매물장 물건. 칸 규칙은 자동매물장(listing2/v2)의 bcMerge 와 같다 */
  function won(n) { n = Math.round(+n / 1e4); if (!(n > 0)) return ''; var e = Math.floor(n / 1e4), m = n % 1e4; return [e ? e + '억' : '', m ? m.toLocaleString('ko-KR') + '만' : ''].filter(Boolean).join(' '); }
  function cut(v, n) { return String(v == null ? '' : v).slice(0, n); }
  function noFloor(v) { return String(v || '').replace(FLOOR, ' ').replace(/\(\s*\)/g, ' ').replace(/\s{2,}/g, ' ').trim(); }
  function fields(x) {
    var rent = [x.deposit ? '보증금 ' + won(x.deposit) : '', x.monthly ? '월 ' + won(x.monthly) : ''].filter(Boolean).join(' / '), addr = cut(x.addr, 60);
    return { title: noFloor(x.title) || [x.addr, x.kind].filter(Boolean).join(' ') || '제목 없음', addr: addr, region: addr.replace(/\s*(산\s*)?\d.*$/, ''), type: cut(x.kind, 40), kind: cut(x.kind, 40), deal: cut(x.dealType, 20) || '매매',
      price: won(x.price) || (x.price ? '' : rent), area: x.areaP ? Math.round(x.areaP).toLocaleString('ko-KR') + '평' : x.areaM2 ? x.areaM2 + '㎡' : '',
      features: noFloor([(x.tags || []).join(' · '), x.price ? rent : '', x.loan ? '융자 ' + won(x.loan) : ''].filter(Boolean).join(' · ')) };
  }
  function listing(x, people) {
    var ph = String(x.phone || '').replace(/\D/g, ''), who = ph.length > 8 && people.filter(function (p) { return p && String(p.phone || '').replace(/\D/g, '') === ph; })[0], t = x.createdAt || Date.now();
    return Object.assign({ _id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), bc: x.id, src: '전자명함', url: '', from: who ? who._id : '', also: [], verdict: '', status: '유효', raw: cut(x.raw, 1500).trim(), contact: true, contactAt: t, star: !!x.starred, tidyAt: Date.now(), createdAt: t, checkedAt: t }, fields(x));
  }
  var SV = ['title', 'addr', 'region', 'type', 'price', 'area', 'deal', 'features', 'zone'];
  function sv(l) { var o = {}; SV.forEach(function (k) { o[k] = String((k === 'type' ? l.type || l.kind : k === 'features' ? l.features || l.info : l[k]) || ''); }); return o; }
  var MAP = { title: ['title'], type: ['kind'], price: ['price', 'deposit', 'monthly', 'dealType', 'priceMode', 'exchange'], deal: ['price', 'deposit', 'monthly', 'dealType', 'priceMode', 'exchange'], area: ['areaM2', 'areaP', 'landM2', 'buildM2'], features: ['tags', 'loan', 'noLoan'], zone: ['zone'], addr: ['addr', 'lat', 'lon', 'pnu', 'gb', 'gbSt', 'hid'] };
  /* 서버 물건 하나를 이 기기 물건으로. old=지금 목록의 같은 물건, src=이 기기에서 처음 넣은 원본.
     서버에서 바뀐 칸만 고쳐 쓰고, 사진·대장·메모·전화는 이 기기 것을 남긴다 */
  function one(l, names, old, src) {
    var x = src || old, now = sv(l), was = src ? sv(fields(src)) : old && old.sv, C = g.KTS_CARD, keepPh = src && old && !(src.photos || []).length ? old.photos : null;
    if (!x) x = convert(l, names, null);
    else if (!was) Object.assign(x, convert(l, names, x));
    else {
      if (src) { was.zone = now.zone; if (C.maskAddr(was.addr) === C.maskAddr(now.addr)) { was.addr = now.addr; was.region = now.region; } }
      var ed = x.ed || {}, ch = SV.filter(function (k) { return was[k] !== now[k] && !(k in ed); });
      if (ch.length) { var c = convert(l, names, src ? null : x); ch.forEach(function (k) { (MAP[k === 'region' ? (now.addr ? '' : 'addr') : k] || []).forEach(function (f) { x[f] = c[f]; }); if (k === 'type' || k === 'addr') { if (!src || !(x.photos || []).length) { x.photos = c.photos; x.plate = c.plate; x.plateKey = c.plateKey; } } }); }
    }
    if (keepPh) x.photos = keepPh;
    x.id = PRE + l._id; x.sv = now; x.createdAt = l.contactAt || l.createdAt || x.createdAt || Date.now(); x.starred = !!l.star; x.demo = 0; delete x.gone;
    if (l.bc) x.bc = l.bc; else delete x.bc;
    return x;
  }
  /* 이 기기에만 있는 물건: 화면 목록 + 물건표가 디스크에 적은 것 + 보관해 둔 것 */
  function locals() {
    var S = state(), out = {}; keep.concat(get('kts_bc_items', []) || [], (S && S.items) || []).forEach(function (x) { if (x && x.id && !mineId(x.id) && !x.demo) out[x.id] = x; }); return out;
  }
  /* 031 — 준 사람이 돌리지 말라고 한 물건은 명함에 싣지 않는다. 식은 shared/realty-rules.js isHold030 과 같다 */
  var RE_HOLD = /(?:돌리|뿌리|흘리|퍼뜨리|퍼트리|유포하|노출하|오픈하|공유하|전달하|배포하|유출하|소문\s*내|내돌리|올리|알리|넘기)지\s*(?:는\s*)?(?:마|말|않|좀\s*마)|돌리마|뿌리마|올리마(?=세|시|십)|(?:공유|유출|전달|배포|유포|오픈|노출|공개|외부\s*유출|재전송|돌리기|뿌리기)\s*(?:은|는|를|을)?\s*(?:절대\s*)?(?:금지|금물|불가|하지\s*(?:마|말)|사절|x(?![a-z])|X(?![A-Za-z])|×|❌|🚫|노노|안\s*(?:됨|돼|됩))|광고\s*(?:금지(?!\s*(?:구역|지역))|하지\s*(?:마|말)|x(?![a-z])|X(?![A-Za-z])|×)|비공개\s*(?:물건|매물|요망|부탁|입니다)|(?:비밀|보안)\s*(?:유지|엄수|부탁|요망|지켜)|혼자만\s*(?:보|아|알)|(?:본인|사장님)만\s*(?:보|아|알)|다른\s*(?:데|곳|분|부동산|사람)(?:에|에게|한테|께)?(?:는|도)?\s*(?:절대\s*)?(?:주지|보내지|말하지|얘기하지|이야기하지)\s*(?:마|말)|대외비/;
  function held(l) { return l.hold === true || (l.hold == null && RE_HOLD.test(String(l.raw || '').replace(/\s+/g, ' '))); }
  function apply(data, rev, sent) {
    var S = state(); if (!S) return; sent = sent || {};
    var names = (data.people || []).map(function (p) { return p && p.name; }).filter(function (n) { return n && n.length > 1; });
    var mine = (data.listings || []).filter(function (l) { return l.contact && (l.status || '유효') === '유효'; });
    var cur = S.items || [], before = JSON.stringify(cur), by = {}, loc = locals(), used = {}, all = [], keptBefore = JSON.stringify(keep), again = false; cur.forEach(function (x) { by[x.id] = x; });
    var S0 = seen; seen = {};
    mine.forEach(function (l) {
      if (held(l)) { if (l.bc) used[l.bc] = 1; used[PRE + l._id] = 1; return; }   /* 싣지만 않는다 — 명함 매물 표시는 그대로 */
      var id = PRE + l._id, src = l.bc && loc[l.bc], up = sent[l.bc];
      if (up && !by[l.bc]) { seen[id] = !!l.star; used[l.bc] = 1; again = true; return; }   /* 올리는 사이에 지운 물건 */
      var star = up ? !!src.starred : null, x = one(l, names, by[id], src);
      if (l.bc) used[l.bc] = 1; used[id] = 1; seen[id] = !!l.star; if (star !== null && star !== seen[id]) { x.starred = star; again = true; }
      all.push(x);
    });
    /* 목록에서 빠지는 것 중 이 기기에서 넣은 물건은 원래 번호로 보관한다 */
    var out = cur.filter(function (x) { return mineId(x.id) && x.bc && !used[x.id] && !used[x.bc]; }).map(function (x) { var y = Object.assign({}, x, { id: x.bc }); delete y.bc; delete y.sv; return y; });
    Object.keys(loc).forEach(function (id) { if (!used[id]) { loc[id].gone = 1; out.push(loc[id]); } });
    if (!stash(out, 1)) { seen = S0; return; }
    if (disk(all)) { keep = keep.filter(function (k) { return !used[k.id]; }); if (JSON.stringify(keep) !== keptBefore) put(KEEP, keep); put(REV, rev); }
    S.items = all; all.forEach(function (x) { if (!x.ed) base[x.id] = fields(x); });
    if (JSON.stringify(all) !== before) repaint();
    say('자동매물장과 이어져 있어요 · 내 명함 물건 ' + mine.length + '건');
    if (again) setTimeout(check, 0);
  }
  /* 이 기기에서 새로 넣거나 고친 것을 서버에 적는다. 적을 것이 없으면 받은 그대로 돌려준다 */
  function upload(j, n) {
    var d = j.data || {}; ['listings', 'people', 'links', 'matches'].forEach(function (k) { if (!Array.isArray(d[k])) d[k] = []; });
    var L = d.listings, P = d.people, skip = (d.conf && d.conf.bcSkip) || [], loc = locals(), sent = {}, eds = [];
    Object.keys(loc).forEach(function (id) {
      var x = loc[id]; if (x.gone || skip.indexOf(id) >= 0 || L.some(function (l) { return l.bc === id; })) return;
      var raw = cut(x.raw, 1500).trim(), same = raw && L.filter(function (l) { return !l.bc && String(l.raw || '').trim() === raw; })[0];
      if (same) { same.bc = id; same.contact = true; same.contactAt = same.contactAt || Date.now(); if (x.starred) same.star = true; } else L.push(listing(x, P));
      if (((state() || {}).items || []).indexOf(x) >= 0) sent[id] = 1; else sent[id] = 0;
    });
    ((state() || {}).items || []).forEach(function (x) {
      if (!x.ed) return; var l = L.filter(function (l) { return PRE + l._id === x.id; })[0]; if (!l) return;
      eds.push([x, JSON.stringify(x.ed)]); Object.keys(x.ed).forEach(function (k) { l[k] = x.ed[k]; }); });
    if (!Object.keys(sent).length && !eds.length) return Promise.resolve({ data: d, rev: j.rev, sent: sent });
    return post({ mode: 'save', baseRev: j.rev, baseTag: j.tag, data: d }).then(function (r) {
      if (r && r.ok) { wrote = { rev: r.rev, at: Date.now() }; eds.forEach(function (e) { if (JSON.stringify(e[0].ed) === e[1]) { var l = L.filter(function (l) { return PRE + l._id === e[0].id; })[0]; delete e[0].ed; e[0].sv = sv(l); } }); return { data: r.data || d, rev: r.rev, sent: sent }; }
      if (r && r.code === 'stale' && n > 0) return post({ mode: 'load' }).then(function (k) { if (!k || !k.ok) throw k; return upload(k, n - 1); });
      throw r;
    });
  }
  function edited() {   /* 물건을 고쳤으면 달라진 칸만 표시해 둔다 — 특징 글은 서버 글이 이 기기 것과 같을 때만(더 자세한 글을 덮지 않게) */
    var S = state(), any = 0; ((S && S.items) || []).forEach(function (x) {
      var b = mineId(x.id) && base[x.id]; if (!b) return; var f = fields(x), ed = x.ed || {};
      Object.keys(f).forEach(function (k) { if (f[k] !== b[k] && (k !== 'features' || (x.sv && x.sv.features === b.features))) ed[k] = f[k]; });
      if (Object.keys(ed).length) { x.ed = ed; base[x.id] = f; any = 1; } });
    if (any) disk(S.items);
  }
  function waiting() { return Object.keys(locals()).filter(function (id) { return !locals()[id].gone; }).length; }
  function sync(force) {
    if (busy) { if (force) { clearTimeout(later); later = setTimeout(function () { sync(true); }, 900); } return; }
    if (!force && Date.now() - last < 11500) return; busy = true; last = Date.now();
    post({ mode: 'load' }).then(function (j) {
      if (j && j.ok) {
        if (j.rev < wrote.rev && Date.now() - wrote.at < 90000) return;   /* 서버 사본이 퍼지는 데 최대 60초 — 방금 적은 것보다 옛것이면 다음 번에 받는다 */
        if (diff()) { setTimeout(check, 0); return; }   /* 방금 누른 것을 아직 못 적었으면 덮지 않는다 */
        var S = state(); if (j.rev === get(REV, null) && S && S.items && Object.keys(seen).length === S.items.length && !S.items.some(function (x) { return !mineId(x.id) || x.ed; }) && !waiting()) return;
        return upload(j, 3).then(function (r) { if (diff()) { setTimeout(check, 0); return; } apply(r.data, r.rev, r.sent); }, function () { say('이 기기에서 넣은 것을 자동매물장에 아직 못 올렸어요. 이 기기에 그대로 있으니 잠시 뒤 다시 올릴게요'); });
      }
      if (j && j.code === 'bad_token') {   /* 마지막 서버 사본만 보여 주고, 새로 넣은 것은 보관했다가 로그인하면 올린다 */
        var T = state(), loc = locals(), ids = Object.keys(loc); if (T && T.items && ids.length && stash(ids.map(function (id) { return loc[id]; }))) { var was = T.items.length; T.items = T.items.filter(function (x) { return mineId(x.id); }); disk(T.items); if (T.items.length !== was) repaint(); }
        var n = waiting(); say('자동매물장 로그인이 끝났어요. 자동매물장에서 번호를 다시 넣으면 이어져요' + (n ? ' · 새로 넣은 물건 ' + n + '건은 보관 중이에요' : '')); return;
      }
      say('자동매물장 자료를 못 받았어요');
    }).catch(function () { say('자동매물장 자료를 못 받았어요. 인터넷을 확인해 주세요'); }).then(function () { busy = false; });
  }
  /* 매물장에서 누른 별표·버리기를 자동매물장에 적는다. 그사이 다른 기기가 고쳤으면 새로 받아 다시 적는다 */
  function push(ch, n) {
    return post({ mode: 'load' }).then(function (j) {
      if (!j || !j.ok || !j.data) throw j;
      var hit = 0; j.data.listings.forEach(function (l) { var c = ch[PRE + l._id]; if (c) { Object.assign(l, c); hit = 1; } });
      return hit ? post({ mode: 'save', baseRev: j.rev, baseTag: j.tag, data: j.data }) : { ok: true };
    }).then(function (r) { if (r && r.ok) { if (r.rev) wrote = { rev: r.rev, at: Date.now() }; return; } if (r && r.code === 'stale' && n > 0) return push(ch, n - 1); throw r; });
  }
  function diff() { var S = state(), by = {}; ((S && S.items) || []).forEach(function (x) { by[x.id] = x; }); return Object.keys(seen).some(function (id) { return !by[id] || !!by[id].starred !== seen[id]; }); }
  function check() {
    var S = state(); if (!S) return; if (busy) { if (diff()) setTimeout(check, 700); return; } var by = {}, ch = {}, any = 0; (S.items || []).forEach(function (x) { by[x.id] = x; });
    Object.keys(seen).forEach(function (id) { var x = by[id]; if (!x) { ch[id] = { contact: false, star: false }; any = 1; } else if (!!x.starred !== seen[id]) { ch[id] = { star: !!x.starred }; any = 1; } });
    if (!any) return; busy = true;
    var before = seen; seen = {}; Object.keys(before).forEach(function (id) { if (by[id]) seen[id] = !!by[id].starred; });
    push(ch, 3).then(function () { last = 0; say('자동매물장과 이어져 있어요 · 내 명함 물건 ' + (S.items || []).filter(function (x) { return mineId(x.id); }).length + '건'); }).catch(function () { seen = before; say('방금 누른 것을 자동매물장에 못 적었어요. 잠시 뒤 다시 눌러 주세요'); }).then(function () { busy = false; });
  }
  document.addEventListener('click', function () { setTimeout(check, 400); }, true);   /* 별표 단추가 누름을 막아도 받게 먼저 듣는다 */
  new MutationObserver(line).observe(document.getElementById('v-list'), { childList: true });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { touched = Date.now(); sync(); } });
  ['pointerdown', 'keydown', 'scroll'].forEach(function (t) { document.addEventListener(t, function () { touched = Date.now(); }, { capture: true, passive: true }); });
  setInterval(function () { if (!document.hidden && Date.now() - touched < 300000) sync(); }, 3000);   /* 다른 기기에서 고친 것도 15초 안에. 5분 동안 손대지 않으면 쉰다 */
  /* 새로 담거나 고친 뒤 — 바로 물건표로 넘어가면 그 화면이 원래 번호로 물건을 찾으므로 잠깐 기다렸다 올린다 */
  g.addEventListener('kts:bc-changed', function () { edited(); if (keep.length) put(KEEP, keep); clearTimeout(later); later = setTimeout(function () { sync(true); }, 3000); });
  g.KTS_OWNER = {
    find: function (id) { return keep.filter(function (x) { return x.id === id && !x.gone; })[0] || null; },
    take: function (list) { var S = state(), have = {}; ((S && S.items) || []).forEach(function (x) { have[x.id] = 1; if (x.bc) have[x.bc] = 1; }); var add = (list || []).filter(function (x) { return x && x.id && !mineId(x.id) && !have[x.id]; }); return stash(add); }
  };
  ((state() || {}).items || []).forEach(function (x) { if (mineId(x.id) && !x.ed) base[x.id] = fields(x); });
  var s = document.createElement('script'); s.src = '/listing2/v2/card.js?v=20261228u'; s.onload = function () { sync(true); }; document.head.appendChild(s);
})(window);
