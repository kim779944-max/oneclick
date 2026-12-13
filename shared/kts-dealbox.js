/* 023 — 수집 대기함(/buyer-match/ · /inbox/ · /listing/ 이 같이 읽는다).
   저장: localStorage['kts_dealbox_v1'] — 이 기기 안에만. AI로 보내는 글은 번호를 먼저 가리고, 번호는 원문에서 직접 뽑는다.
   AI는 구해요/팝니다 구분과 요약만, 금액·면적·지번은 규칙(realty-rules.js)이 정한다. split·ingest 만 Promise, 나머지는 전부 동기. */
(function (w) {
  'use strict';
  var K = 'kts_dealbox_v1', KDAY = 'kts_bm_ai_day', KBOX = 'kts_box_v1', CAP = 10, BASE = [];
  var API = /pages\.dev$|^localhost$/.test(location.hostname) ? '/api/buyer-match' : 'https://oneclick-4ex.pages.dev/api/buyer-match';
  function S(v, n) { return v == null ? '' : String(v).slice(0, n || 500).trim() }
  function p2(n) { return String(n).padStart(2, '0') }
  function ymd(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) }
  function stamp(d) { d = d || new Date(); return ymd(d) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()) }
  function https(u) { return /^https:\/\//.test(u || '') ? String(u) : '' }
  function R() { return w.KTS_REALTY || null }
  /* 지문 16자리(동기여야 해서 sha1 대신 53비트 해시 둘을 이어 쓴다) */
  function h53(s, seed) {
    var a = 0xdeadbeef ^ seed, b = 0x41c6ce57 ^ seed, i, c;
    for (i = 0; i < s.length; i++) { c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677) }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (b >>> 0).toString(16).padStart(8, '0') + (a >>> 0).toString(16).padStart(8, '0');
  }
  function squash(s) { return String(s || '').replace(/[\s.,·:;'"~!?()\[\]\/*_-]+/g, '') }
  function hash(s) { return h53(squash(s), 7) }
  /* 번호 */
  var RE_TEL = /(?:01[016789]|050\d|070|0[2-6]\d?)[-\s.]?\d{3,4}[-\s.]?\d{4}/;
  function tel(s) { var m = String(s || '').match(/01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/) || String(s || '').match(RE_TEL); return m ? m[0].trim() : '' }
  function normTel(s) { var d = String(s || '').replace(/\D/g, ''); return d.indexOf('82') === 0 ? '0' + d.slice(2) : d }
  function mask(s) { return String(s || '').replace(new RegExp('(^|[^\\d-])(' + RE_TEL.source + ')(?!\\d)', 'g'), function (_, a, t) { return a + t.replace(/\D/g, '').slice(0, 3) + '-****-****' }) }

  function blank() { return { v: 1, at: '', items: [], log: [], seen: [] } }
  function read() {
    var o = null; try { o = JSON.parse(localStorage.getItem(K) || 'null') } catch (e) {}
    if (!o || !Array.isArray(o.items)) return blank();
    o.log = Array.isArray(o.log) ? o.log : []; o.seen = Array.isArray(o.seen) ? o.seen : []; return o;
  }
  function write(db) {
    db.v = 1; db.at = new Date().toISOString(); db.log = db.log.slice(-300); db.seen = db.seen.slice(-800);
    try { localStorage.setItem(K, JSON.stringify(db)); return { ok: true } } catch (e) { return { ok: false, why: 'full' } }
  }
  function add(items, log, seen) {
    var db = read(), n = 0, dup = 0;
    (items || []).forEach(function (o) {
      if (!o) return;
      if (db.items.some(function (x) { return x.kind === o.kind && (x.fp === o.fp || (o.src && o.src.url && x.src && x.src.url === o.src.url && x.title === o.title)) })) { dup++; return }
      db.items.push(o); n++;
    });
    (seen || []).forEach(function (h) { if (db.seen.indexOf(h) < 0) db.seen.push(h) });
    if (log) db.log.push(log);
    var r = write(db); return { ok: r.ok, why: r.why, added: r.ok ? n : 0, dup: dup };
  }
  function pending(kind) { return read().items.filter(function (x) { return x.status === '신규' && (!kind || x.kind === kind) }) }
  function mark(ids, st) { var db = read(); db.items.forEach(function (x) { if (ids.indexOf(x.id) >= 0 || ids.indexOf('K-' + x.fp) >= 0) x.status = st }); return write(db) }
  function sells() { return read().items.filter(function (x) { return x.kind === 'sell' && x.status !== '버림' }) }

  /* 매칭장이 쓰는 모양 */
  function eok(m) { return m >= 10000 ? Math.floor(m / 10000) + '억' + (m % 10000 ? ' ' + (m % 10000).toLocaleString('ko-KR') + '만' : '') : m.toLocaleString('ko-KR') + '만' }
  function toSell(x) {
    return { _id: 'K-' + x.fp, fp: x.fp, title: x.title, region: x.region, propType: x.propType, deal: x.deal, price: x.price, area: x.area, features: x.features,
      source: x.src && x.src.name || '수집', url: x.src && x.src.url || '', postedAt: x.src && x.src.postedAt || '', phone: x.phone || '', open: '/listing/?m=K-' + x.fp, mine: true };
  }
  function fromBase(l) {
    var p = l.price || {};
    return { _id: l.id, title: l.title, region: String(l.address || '').replace(/\(.*$/, '').trim(), propType: l.type || '', deal: l.deal || '', price: p.sale ? eok(p.sale) : p.deposit ? '보 ' + eok(p.deposit) + (p.rent ? ' / 월 ' + eok(p.rent) : '') : '',
      area: l.facts && (l.facts.gross || l.facts.site) || '', features: '', source: '매물장', url: '', phone: '', open: '/listing/?m=' + encodeURIComponent(l.id), mine: true, base: true, sample: !!l.sample };
  }
  function setBase(list) { BASE = (list || []).map(fromBase) }
  function byId(id) {
    id = String(id); var b = BASE.filter(function (x) { return x._id === id })[0]; if (b) return b;
    if (id.indexOf('K-') !== 0) return null;
    var x = read().items.filter(function (o) { return 'K-' + o.fp === id })[0]; return x ? toSell(x) : null;
  }
  function forMatch() {                    /* 예시(가상) 매물은 손님 후보로 쓰지 않는다 */
    return BASE.filter(function (b) { return !b.sample }).concat(sells().map(toSell))
      .map(function (s) { return { id: s._id, t: s.title, r: s.region, k: s.propType, d: s.deal, p: s.price, a: s.area, f: s.features, from: '매물장' } });
  }
  /* 매물장(listing/data/listings.json) 모양 — 항상 비공개, 연락처·원문은 넣지 않는다 */
  function forListing() {
    return sells().map(function (x) {
      var m = x.man || {}, p = {};
      if (m.sale) p.sale = m.sale; if (m.deposit != null) p.deposit = m.deposit; if (m.rent != null) p.rent = m.rent;
      return { id: 'K-' + x.fp, title: x.title, deal: x.deal, type: x.propType, address: x.addr || x.region, lat: null, lng: null, price: p, facts: { site: x.area || null, behind: x.features || null },
        leases: [], photos: [], private: true, ai: true, source: { name: x.src && x.src.name || '' } };
    });
  }

  /* ── 하루 한도(매칭장과 같은 칸에서 센다) ── */
  function day() { var d; try { d = JSON.parse(localStorage.getItem(KDAY) || '{}') } catch (e) {} var t = ymd(new Date()); return d && d.d === t ? d : { d: t, split: 0, match: 0 } }
  function bump(n) { var d = day(); d.split = Math.max(0, (d.split || 0) + n); try { localStorage.setItem(KDAY, JSON.stringify(d)) } catch (e) {} }
  function err(c) { var e = new Error(c); e.code = c; return e }
  function split(text, src) {
    if ((day().split || 0) >= CAP) return Promise.reject(err('quota_split'));
    bump(1);
    var ac = new AbortController(), tm = setTimeout(function () { ac.abort() }, 90000);
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ac.signal, body: JSON.stringify({ mode: 'split', text: mask(text), defaultSource: src || '' }) })
      .then(function (r) { return r.json().then(function (j) { if (!j.ok) throw err(j.code || 'ai_fail'); return j }, function () { throw err(r.status === 429 ? 'rate_limited' : 'ai_fail') }) })
      .catch(function (e) { if (e.code && typeof e.code === 'string') throw e; bump(-1); throw err(ac.signal.aborted ? 'timeout' : 'offline') })
      .then(function (j) { clearTimeout(tm); return j }, function (e) { clearTimeout(tm); throw e });
  }

  /* ── 글 나누기·규칙 ── */
  var RE_BUY = /구해요|구합니다|구함|구해\s*봅니다|찾아요|찾습니다|찾고\s*있|삽니다|매수\s*(?:희망|원해|원합|합니다)|구매\s*희망|구하(?:고|는\s*중)/;
  var RE_TENANT = /(?:세입자|임차인|매수자|매수인|손님|주인)[^\n]{0,6}(?:구|찾)/;
  function isBuy(t) { return /구분\s*[:：]\s*구해요/.test(t) || (!/구분\s*[:：]\s*팝니다/.test(t) && RE_BUY.test(t) && !RE_TENANT.test(t)) }
  function strip(t) { var r = R(); return String(t || '').split(/\r?\n/).map(function (l) { return r && r.stripChatPrefix && !/^\s*(?:출처|링크|구분|제목|본문|플랫폼|작성일)\s*[:：]/.test(l) ? r.stripChatPrefix(l) : l }).join('\n').trim() }
  function hasPlace(t) { var r = R(); return !r || !!(r.regionOf(r.clean(t)) || (r.addrOf && r.addrOf(t))) }
  /* 빈 줄로 나눈 조각 중 지역 없이 금액·면적·번호만 있는 것은 앞 글의 뒷부분이다 */
  function glue(a) {
    var out = [];
    a.forEach(function (b) {
      var p = out[out.length - 1];
      if (p && p.k === b.k && !/^(?:출처|제목|구분|링크)\s*[:：]/m.test(b.t) && !isBuy(b.t) && !hasPlace(b.t) && (/\d[\d,.]*\s*(?:억|만|평|㎡)/.test(b.t) || tel(b.t)) && !/인증번호|배송|승인|출금|결제|수신거부/.test(b.t)) p.t += '\n' + b.t;
      else out.push(b);
    });
    return out;
  }
  function blocksOf(text, src) {
    var t = String(text || '').trim(), hard = /^\s*-{3,}\s*$/m.test(t);
    if (!t) return [];
    var a = t.split(hard ? /^\s*-{3,}\s*$/m : /\n\s*\n/).map(strip).filter(Boolean).map(function (x) { return { t: x, k: 'p', src: src || {} } });
    return hard ? a : glue(a);
  }
  function todayInbox() {                  /* 오늘 받은 문자·카톡 — 읽기만 한다 */
    var B; try { B = JSON.parse(localStorage.getItem(KBOX) || 'null') } catch (e) {} if (!B || !Array.isArray(B.msgs)) return [];
    var t0 = ymd(new Date()), TH = {}, P = {}; (B.threads || []).forEach(function (t) { TH[t.id] = t }); (B.people || []).forEach(function (p) { P[p.id] = p });
    var a = B.msgs.filter(function (m) { return m.dir === 'in' && m.text && ymd(new Date(m.at)) === t0 }).sort(function (x, y) { return x.threadId === y.threadId ? (x.at < y.at ? -1 : 1) : x.threadId < y.threadId ? -1 : 1 })
      .map(function (m) { var th = TH[m.threadId] || {}, p = P[th.personId] || {}; return { t: strip(m.text), k: m.threadId, tel: p.phone || '', who: p.name && !/\d{4}/.test(p.name) ? p.name : '', src: { type: th.ch || 'sms', name: th.ch === 'kakao' ? '카톡' : '문자', url: '', postedAt: t0 } } });
    return glue(a);
  }
  /* 잡음 거르기 — AI 를 부르기 전에 끝낸다. 짧은 「구해요」 글은 점수가 낮아도 살린다 */
  function rules(blocks) {
    var r = R(), keep = [], noise = [];
    blocks.forEach(function (b) {
      var v = r ? r.verdict(b.t) : { kind: 'hold', why: [] }, ad = /^제외/.test((v.why || [])[0] || ''), buy = isBuy(b.t);
      if (v.kind === 'noise' && (ad || !buy || !(hasPlace(b.t) || /원룸|투룸|아파트|빌라|주택|토지|땅|상가|사무실|공장|창고|임야/.test(b.t)))) { noise.push(b); return }
      b.v = v.kind; b.buy = buy; b.l = r ? r.parseOne(b.t) : {}; b.h = hash(b.t); keep.push(b);
    });
    return { keep: keep, noise: noise };
  }
  var TYPES = [[/아파트/, '아파트'], [/빌라|연립|다세대/, '빌라'], [/전원|단독|농가|주택/, '단독·전원주택'], [/오피스텔/, '오피스텔'], [/원룸|투룸/, '원룸'], [/사무실/, '사무실'], [/공장|창고/, '공장·창고'], [/상가|근린|건물|점포/, '상가'], [/토지|임야|대지|농지|전답|땅|부지/, '토지']];
  function typeOf(s) { for (var i = 0; i < TYPES.length; i++) if (TYPES[i][0].test(s || '')) return TYPES[i][1]; return '' }
  function has(a, r) { var n = String(r || '').match(/\d[\d,.]*/); return !!(n && String(a || '').indexOf(n[0]) >= 0) }      /* AI가 쓴 면적에 규칙 값이 들어 있으면 더 자세한 쪽을 쓴다 */
  function man(v) { return v ? Math.round(v / 1e4) : undefined }
  function mk(kind, o, b, one, ai) {
    var r = R(), l = one ? b.l || {} : {}, sell = kind === 'sell', src = b.src || {}, url = https(o.url) || https((b.t.match(/https:\/\/[^\s)]+/) || [])[0]) || src.url || '';
    var m = { sale: man(l.sale), deposit: l.deposit != null ? man(l.deposit) || 0 : undefined, rent: man(l.monthly) }, price = l.price || S(o.price, 80);
    if (sell && !m.sale && m.deposit == null && !m.rent && price && r) m.sale = man(r.wonNum(price));
    var x = { kind: kind, status: '신규', title: mask(S(o.title, 80) || S(l.title, 80) || S(b.t.split('\n')[0], 60)), region: (sell && l.jibun && /\d/.test(o.region || '') && S(l.addr, 60)) || S(o.region, 60) || S(l.region, 60), propType: S(o.propType, 30) || typeOf(l.kind || b.t), deal: S(o.deal, 20) || (/매매|전세|월세|교환/.exec(l.type || b.t) || [''])[0],
      price: sell ? price : '', area: sell ? (has(o.area, l.area) ? S(o.area, 80) : S(l.area, 60) || S(o.area, 80)) : (S(o.area, 80) || S(l.area, 60)), features: sell ? mask(S(o.features, 120)) : '', budget: '', purpose: sell ? '' : mask(S(o.purpose, 120)),
      addr: sell ? S(l.addr || '', 80) : '', man: sell ? m : undefined, phone: tel(b.t) || b.tel || '', who: b.who || '',
      src: { type: src.type || 'paste', name: S(o.source, 60) || S((b.t.match(/^\s*출처\s*[:：]\s*(.+)$/m) || [])[1], 60) || src.name || '붙여넣기', url: url, postedAt: S(o.postedAt, 20) || src.postedAt || ymd(new Date()) },
      raw: b.t.slice(0, 500), gotAt: stamp(), ai: !!ai };
    if (!sell && !S(o.title, 80) && (x.region || x.propType)) x.title = [x.region, x.propType, x.deal === '미정' ? '' : x.deal, '구합니다'].filter(Boolean).join(' ');
    if (!sell) { var rb = l.price && r ? r.wonNum(l.price) : 0, ab = o.budget && r ? r.wonNum(o.budget) : 0; x.budget = rb && ab && Math.abs(rb - ab) > 1e4 ? l.price : S(o.budget, 60) || S(l.price, 60) }
    x.fp = h53(sell && l.jibun ? 's|' + squash(l.jibun) + '|' + x.propType + '|' + squash(x.price) + '|' + squash(x.area) : kind + '|' + squash(b.t).slice(0, 900) + (one ? '' : '|' + squash(x.title)), 23);
    x.id = 'dl-' + x.fp; return x;
  }
  /* AI 답을 원문 덩이에 되돌려 붙이기: 글 번호 링크 → 원래 링크 → 제목. 못 찾으면 번호를 비운다(남의 번호를 붙이지 않게) */
  var TAG = 'https://post.invalid/';
  function home(o, keep) {
    var u = String(o.url || ''), b = u.indexOf(TAG) === 0 ? keep[parseInt(u.slice(TAG.length), 10) - 1] : null; if (b) return b;
    if (o.url) { b = keep.filter(function (x) { return x.t.indexOf(o.url) >= 0 })[0]; if (b) return b }
    if (keep.length === 1) return keep[0];
    var t = squash(o.title).slice(0, 10); return t.length > 5 ? keep.filter(function (x) { return squash(x.t).indexOf(t) >= 0 })[0] || null : null;
  }
  function ingest(opt) {
    opt = opt || {}; var step = opt.step || function () {};
    var all = blocksOf(opt.text, opt.src).concat(opt.inbox ? todayInbox() : []), raw = all.length, q = rules(all), db = read(), seenN = 0;
    var keep = q.keep.filter(function (b) { if (db.seen.indexOf(b.h) >= 0) { seenN++; return false } return true });
    var res = { raw: raw, sell: 0, buy: 0, noise: q.noise.length, dup: seenN, ai: false, why: '', partial: false };
    step(2); if (!keep.length) return Promise.resolve(res);
    /* 링크가 없는 글에는 가짜 링크로 글 번호를 실어 보낸다 — AI 답이 어느 글에서 나왔는지 되찾아 번호를 잘못 붙이지 않게 */
    var sent = keep.map(function (b, i) { return /https:\/\//.test(b.t) ? b.t : '링크: ' + TAG + (i + 1) + '\n' + (/^\s*제목\s*[:：]/m.test(b.t) ? '' : '본문: ') + b.t });
    var text = sent.join('\n---\n'); if (text.length > 60000) { res.why = 'too_long'; return Promise.resolve(res) }
    function done(items, seen) {
      var a = add(items, { at: stamp(), what: opt.inbox ? 'inbox+paste' : 'paste', n: items.length, sell: items.filter(function (x) { return x.kind === 'sell' }).length, buy: items.filter(function (x) { return x.kind === 'buy' }).length, note: (res.ai ? 'AI 1회' : '규칙만') + '·잡음 ' + res.noise }, seen);
      if (!a.ok) { res.why = 'full'; return res }
      res.dup += a.dup; res.added = a.added; items.forEach(function (x) { res[x.kind]++ }); return res;
    }
    return split(text, '').then(function (j) {
      res.ai = true; res.partial = !!j.partial; var rows = [], cnt = {};
      [['buyers', 'buy'], ['sellers', 'sell']].forEach(function (z) { (Array.isArray(j[z[0]]) ? j[z[0]] : []).forEach(function (o) { if (!o || !(o.title || o.region)) return; var b = home(o, keep), i = b ? keep.indexOf(b) : -1; cnt[i] = (cnt[i] || 0) + 1; rows.push([z[1], o, b, i]) }) });
      var items = rows.map(function (x) { var o = Object.assign({}, x[1], { source: '', url: String(x[1].url || '').indexOf(TAG) === 0 ? '' : x[1].url }); return mk(x[0], o, x[2] || { t: [o.title, o.region, o.price || o.budget].join(' '), src: opt.src || {} }, x[3] >= 0 && cnt[x[3]] === 1, true) });
      var got = keep.filter(function (b, i) { return cnt[i] });
      if (!res.partial) res.noise += keep.length - got.length;      /* AI가 분양 홍보·잡담으로 버린 글 */
      return done(items, (res.partial ? got : keep).map(function (b) { return b.h }));
    }, function (e) {
      res.why = e.code || 'ai_fail';                                /* AI가 안 돼도 0건이 되지 않게 — 확실한 글만 규칙으로 */
      var sure = keep.filter(function (b) { return b.v === 'listing' || (b.buy && hasPlace(b.t)) }); res.left = keep.length - sure.length;
      return done(sure.map(function (b) { return mk(b.buy ? 'buy' : 'sell', {}, b, true, false) }), sure.map(function (b) { return b.h }));
    });
  }
  /* 수집 파일(번호·원문 없음 원칙) — 검사만 하고, 넣기는 사람이 누른 뒤 */
  function readFile(txt) {
    var o; try { o = JSON.parse(txt) } catch (e) { return null } if (!o || !Array.isArray(o.items)) return null;
    var f = o.from || {}, r = R();
    var items = o.items.filter(function (x) { return x && (x.kind === 'buy' || x.kind === 'sell') && (x.title || x.region) }).slice(0, 500).map(function (x) {
      var it = { kind: x.kind, status: '신규', title: mask(S(x.title, 80)), region: S(x.region, 60), propType: S(x.propType, 30), deal: S(x.deal, 20), price: S(x.price, 80), area: S(x.area, 80), features: mask(S(x.features, 120)), budget: S(x.budget, 60), purpose: mask(S(x.purpose, 120)), addr: S(x.addr, 80),
        man: x.kind === 'sell' && r && x.price ? { sale: man(r.wonNum(x.price)) } : undefined, phone: '', who: '', src: { type: 'file', name: S(f.community, 60) || '수집 파일', url: https(x.url), postedAt: S(x.postedAt, 20), prio: +f.prio || null }, raw: '', gotAt: stamp(), ai: true };
      it.fp = h53(it.kind + '|' + (it.src.url || squash([it.title, it.region, it.price || it.budget, it.area, it.src.postedAt].join('|'))), 23); it.id = 'dl-' + it.fp; return it;
    });
    return { name: S(f.community, 60) || '수집 파일', items: items, buy: items.filter(function (x) { return x.kind === 'buy' }).length, sell: items.filter(function (x) { return x.kind === 'sell' }).length };
  }

  /* 인박스에서 실제로 나간 물건 → 손님 히스토리(번호 숫자만 비교). 새로 생긴 것만 돌려준다 */
  function fromInbox(b) {
    var t = normTel(b.phone), B; if (t.length < 9) return [];
    try { B = JSON.parse(localStorage.getItem(KBOX) || 'null') } catch (e) {} if (!B || !Array.isArray(B.sent)) return [];
    var ids = (B.people || []).filter(function (p) { return normTel(p.phone) === t }).map(function (p) { return p.id }), have = {};
    (b.hist || []).forEach(function (h) { have[h.src + '|' + h.at + '|' + h.sellId] = 1 });
    return B.sent.filter(function (s) { return s.listingId && s.ok !== false && ids.indexOf(s.personId) >= 0 }).map(function (s) { return { at: stamp(new Date(s.at)), kind: '발송', sellId: s.listingId, title: S(s.title || s.listingId, 80), ch: s.ch === 'kakao' ? '카톡' : '문자', memo: '인박스 기록', by: '대표', src: 'inbox' } })
      .filter(function (h) { var k = h.src + '|' + h.at + '|' + h.sellId; if (have[k]) return false; have[k] = 1; return true });
  }
  function hasKakao(phone) { var t = normTel(phone), B; if (t.length < 9) return false; try { B = JSON.parse(localStorage.getItem(KBOX) || 'null') } catch (e) {} if (!B) return false; var ids = (B.people || []).filter(function (p) { return normTel(p.phone) === t }).map(function (p) { return p.id }); return (B.threads || []).some(function (x) { return x.ch === 'kakao' && ids.indexOf(x.personId) >= 0 }) }

  /* ── 추천 문구 채우기 — 조사(은/는·로/으로)를 채운 말에 맞추고, 빈칸은 자연스러운 말로 ── */
  var NONE = { '지역': '말씀하신 지역', '종류': '물건', '거래': '말씀하신 방식', '예산': '말씀하신 예산', '면적': '원하시는 면적', '조건': '말씀하신 조건' };
  function bat(s) { var c = String(s).replace(/[^가-힣0-9]+$/, '').slice(-1), n = c.charCodeAt(0); if (n >= 0xac00 && n <= 0xd7a3) return (n - 0xac00) % 28; return { 0: 21, 1: 8, 3: 16, 6: 1, 7: 8, 8: 8 }[c] || 0 }
  function josa(v, j) { var b = bat(v); return j === '은' || j === '는' ? (b ? '은' : '는') : j === '이' || j === '가' ? (b ? '이' : '가') : j === '을' || j === '를' ? (b ? '을' : '를') : (b && b !== 8 ? '으로' : '로') }
  function lineOf(s) { return [s.region, s.propType, s.deal, s.price, s.area].filter(Boolean).join(' / ') + (s.features ? ' - ' + s.features : '') }
  function msgFill(item, b, cands, conf) {
    conf = conf || {}; var warn = [], list = (cands || []).slice(0, 3), nm = (String(b.contact || '').match(/([가-힣]{2,4})\s*(?:님|씨|사장)/) || [])[1];
    var v = { '지역': b.region, '종류': b.propType, '거래': b.deal === '미정' ? '' : b.deal, '예산': b.budget, '면적': b.area, '조건': b.purpose }, t = String(item.body || '');
    var useList = /\{매물\}|\{n\}/.test(t);
    if (!conf.phone) t = t.replace(/^.*\{번호\}.*\n?/gm, '');
    t = t.replace(/\(([^()]*\{[^()]*)\)/g, function (_, in_) { var a = in_.split(/\s*[·,]\s*/).map(function (x) { return x.replace(/\{(.+?)\}/g, function (_, k) { return v[k] || '' }).trim() }).filter(Boolean); return a.length ? '(' + a.join(', ') + ')' : '' });
    t = t.replace(/\{손님\}/g, nm ? nm + '님' : '고객님').replace(/\{부동산\}/g, conf.agency || '부동산').replace(/\{번호\}/g, conf.phone || '').replace(/\{수신거부\}/g, conf.optout || '[번호 미등록]')
      .replace(/\{매물\}/g, list.length ? list.map(function (s, i) { return (i + 1) + ') ' + lineOf(s) }).join('\n') : '(조건에 맞는 물건을 찾는 중입니다)').replace(/\{n\}/g, String(list.length))
      .replace(/\{(지역|종류|거래|예산|면적|조건)\}(은|는|이(?=\s)|가|을|를|로)?/g, function (_, k, j) { var x = v[k] || NONE[k]; return x + (j ? josa(x, j) : '') })
      .replace(/말씀하신 지역 안에서/g, '말씀하신 지역에서').replace(/(이내|이하|안쪽) 안에서/g, '$1에서').replace(/(이상|이하|이내) 정도면/g, function (_, a) { return a === '이상' ? '이상이면' : a === '이하' ? '이하면' : '이내면' }).replace(/말씀하신 예산 안에서 말씀하신 지역/g, '말씀하신 예산과 지역에서');
    if (item.ch === 'sms') {                 /* (광고)·무료수신거부는 어떤 문구든 한 번씩만 */
      t = t.split('\n').filter(function (l) { return !/^\s*무료\s*수신거부/.test(l) }).join('\n').replace(/^\s*\(광고\)\s*/, '').trim();
      t = '(광고) ' + t + '\n무료수신거부 ' + (conf.optout || '[번호 미등록]'); if (!conf.optout) warn.push('080 번호를 ④ 설정에 넣어 주세요.');
    }
    t = t.replace(/[ \t]+/g, ' ').replace(/ +([.,?!)])/g, '$1').replace(/ *\n */g, '\n').replace(/\n{2,}/g, '\n').trim();
    if (useList && !list.length) warn.push('아직 보낼 후보가 없어요 — 후보를 붙인 뒤 복사하세요.');
    if (/○○|예시 /.test(t)) warn.push('○○·예시 자리는 붙여넣은 뒤 고쳐 주세요.');
    return { text: t, warn: warn, block: item.ch === 'sms' && !conf.optout };
  }

  w.KtsDeal = { KEY: K, read: read, write: write, add: add, pending: pending, mark: mark, sells: sells, forMatch: forMatch, forListing: forListing, setBase: setBase, base: function () { return BASE }, byId: byId, toSell: toSell, split: split, rules: rules, blocksOf: blocksOf, todayInbox: todayInbox, ingest: ingest, readFile: readFile, fromInbox: fromInbox, hasKakao: hasKakao, msgFill: msgFill, mask: mask, tel: tel, stamp: stamp, left: function () { return Math.max(0, CAP - (day().split || 0)) } };
})(window);
