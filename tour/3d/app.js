/* 028 — /tour/ 한 화면 3D. 주소 1번 → 위성 드론 · 도심 3D · 고정밀 3D 가 같은 좌표를 쓴다.
Three.js(city.js)·3D 지도(terrain.html)는 누를 때 붙는다 */
(g => {
'use strict';
var VW = '0C4AD93D-75D2-447B-B533-C5ADDD4A5B2F', DOM = 'autooneclick.com', V = '?v=20261214a';
var MODES = ['sat', 'city', 'terrain'], API = 'https://api.vworld.kr/req/', END = '&key=' + VW + '&domain=' + DOM, RAD = Math.PI / 180, E = encodeURIComponent;
var K = {}, cache = {}, n = 0;
function mk(t) { return document.createElement(t); }
function on(e, t, f) { e.addEventListener(t, f); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => { return '&#' + c.charCodeAt(0) + ';'; }); }
function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k) || ''; localStorage.setItem(k, v); } catch (e) { } return ''; }
function num(v, d) { return Number(v).toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d }); }
/* CORS 가 없어 JSONP. 늦게 온 응답이 에러가 되지 않게 빈 함수로 남긴다 */
function jsonp(url, ms) {
 return new Promise((ok, no) => {
 var cb = '__ktsB3' + (++n), s = mk('script'), end = false;
 function done(f, v) { if (end) return; end = true; clearTimeout(t); s.remove(); g[cb] = () => { }; setTimeout(() => { delete g[cb]; }, 60000); f(v); }
 var t = setTimeout(() => { done(no); }, ms || 12000);
 g[cb] = d => { done(ok, d); };
 s.onerror = () => { done(no); };
 s.src = url + '&callback=' + cb; document.head.appendChild(s);
 });
}
/* 좌표 순서는 경도, 위도 */
function features(data, geom, size) {
 return jsonp(API + 'data?service=data&request=GetFeature&version=2.0&format=json&geometry=true&attribute=true&crs=EPSG:4326&data=' + data +
 '&size=' + size + '&geomFilter=' + E(geom) + END, 20000).then(r => {
 r = r && r.response || {};
 if (r.status === 'NOT_FOUND') return [];
 if (r.status !== 'OK') throw 0;
 return r.result.featureCollection.features || [];
 });
}
function geocode(q, rec) {
 function one(type) {
 rec.geoCalls++;
 return jsonp(API + 'address?service=address&request=getcoord&version=2.0&crs=EPSG:4326&format=json&refine=true&type=' + type +
  '&address=' + E(q) + END).then(r => {
  r = r && r.response;
  if (!r || r.status !== 'OK') throw 0;
  var f = r.refined || {};
  return { lat: +r.result.point.y, lon: +r.result.point.x, addr: f.text || q, pnu: (f.structure || {}).level4LC || '' };
 });
 }
 return one('parcel').catch(() => { return one('road'); });
}
function polys(gm) { return !gm ? [] : gm.type === 'Polygon' ? [gm.coordinates] : gm.type === 'MultiPolygon' ? gm.coordinates : []; }
function areaOf(ps, lat) {
 var a = 111132, o = 111320 * Math.cos(lat * RAD), s = 0;
 ps.forEach(p => { p.forEach(r => { for (var i = 0; i < r.length; i++) { var x = r[i], y = r[(i + 1) % r.length]; s += x[0] * o * y[1] * a - y[0] * o * x[1] * a; } }); });
 return Math.abs(s / 2);
}
/* 같은 위치는 한 번만 찾는다 */
K.ensure = loc => {
 var key = loc.lat != null ? loc.lat + ',' + loc.lon : 'q:' + loc.q;
 if (cache[key]) return cache[key].p;
 var rec = cache[key] = { geoCalls: 0 };
 rec.p = (loc.lat != null ? Promise.resolve({ lat: +loc.lat, lon: +loc.lon, addr: loc.q || '', pnu: '' }) : geocode(loc.q, rec)).then(c => {
 c.rec = rec; c.ring = []; c.diag = 45;
 return features('LP_PA_CBND_BUBUN', 'POINT(' + c.lon + ' ' + c.lat + ')', 1).catch(() => { return []; }).then(f => {
  if (!f.length) return c;
  var p = f[0].properties || {}, m = String(p.jibun || '').trim().match(/^(산\s*)?(\d+(?:-\d+)?)\s*([가-힣]*)$/), x = [], y = [];
  c.ring = polys(f[0].geometry); c.area = areaOf(c.ring, c.lat); c.pnu = p.pnu || c.pnu; c.addr = c.addr || p.addr || '';
  c.jibun = m ? (m[1] ? '산 ' : '') + m[2] : p.jibun || ''; c.jimok = m ? m[3] : ''; c.jiga = +p.jiga || 0; c.gosi = p.gosi_year || '';
  c.ring.forEach(q => { q[0].forEach(v => { x.push(v[0]); y.push(v[1]); }); });
  var w = Math.min.apply(0, x), e = Math.max.apply(0, x), s = Math.min.apply(0, y), t = Math.max.apply(0, y);
  c.mid = [(w + e) / 2, (s + t) / 2]; c.diag = Math.hypot((e - w) * 111320 * Math.cos(c.lat * RAD), (t - s) * 111132);
  return c;
 });
 });
 rec.p.catch(() => { delete cache[key]; });
 return rec.p;
};
function script(src) { return new Promise((ok, no) => { var s = mk('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(); }; document.head.appendChild(s); }); }
K.lib = { features: features, polys: polys, esc: esc, num: num, ls: ls };

var FRAME = '<div class="b3dv"><div class="stage"><div class="pane" data-p="sat"></div><div class="pane" data-p="city" id="b3dCity"></div><div class="pane" data-p="terrain"></div><div class="say" role="status"></div></div><div class="tools"></div></div>' +
 '<dl><div><dt>주소</dt><dd data-v="addr">—</dd></div><div><dt>필지</dt><dd data-v="lot">—</dd></div><div><dt>공시지가</dt><dd data-v="jiga">—</dd></div><div class="c"><dt>건축물대장</dt><dd data-v="bld">—</dd></div></dl>' +
 '<div class="c" data-v="floors"><table><thead><tr><th>층</th><th>주용도</th><th>면적</th><th>비고</th></tr></thead></table></div><p class="legend c" data-v="legend"></p>' +
 '<p class="legend t">공공 3D 지형·건물 서버에서 실시간으로 받아 보여 줍니다. 공개 DEM(격자 30~90m)을 직접 조립하는 위성 드론 뷰와 달리 서버 지형을 그대로 씁니다. 측량 성과가 아닙니다.</p>' +
 '<div class="foot"><p class="src">지형·건물: 공공 공간정보 · 건축물대장</p><button class="cp">링크 복사</button></div>';
function mount(o) {
 var root = o.root, sw = o.sw, main = o.addrInput, box = o.box, btn = [].slice.call(sw.querySelectorAll('button'));
 var mode = 'sat', D = root.dataset, cur = null, seq = 0, aux = null, api = {};
 function q() { return main ? main.value.trim() || (aux ? aux.addr : '') : (o.loc && o.loc.q) || ''; }
 function loc() { if (o.loc) return o.loc; return !main.value.trim() && aux && aux.lat ? { lat: aux.lat, lon: aux.lng, q: aux.addr } : { q: q() }; }
 function $(s) { return root.querySelector(s); }
 function set(k, h) { var e = $('[data-v=' + k + ']'); if (e) e.innerHTML = h; }
 function say(m, t, acts, note) {
 if (!cur) return; cur.msg[m] = t ? { t: t, a: acts || [], n: note } : null; if (m !== mode) return;
 var e = $('.say'), x = cur.msg[m]; e.hidden = !x; e.className = 'say' + (x && x.n ? ' note' : '');
 e.innerHTML = x ? '<div><p>' + x.t + '</p>' + x.a.map(a => { return a === 'drone' ? '<a href="/drone/?q=' + E(q()) + '">드론 뷰 화면 열기</a>' : '<button data-go="' + a + '">' + { sat: '🚁 위성 드론 뷰로 보기', city: '🏢 도심 3D로 보기', terrain: '⛰ 고정밀 3D로 보기' }[a] + '</button>'; }).join('') + '</div>' : '';
 }
 function all(t) { MODES.forEach(m => { cur.msg[m] = t ? { t: t, a: [] } : null; }); }
 function tell(d) { var f = cur && cur.frame; if (f && f.contentWindow) f.contentWindow.postMessage(d, location.origin); }
 function tools(h) { $('.tools').innerHTML = h; }
 function paint() {
 D.mode = mode; btn.forEach(b => { b.setAttribute('aria-selected', b.dataset.m === mode); });
 if (o.satEl) { o.satEl.hidden = mode !== 'sat'; root.hidden = mode === 'sat'; if (mode === 'sat' && o.satEl._rs) o.satEl._rs(); }
 if (!cur) return;
 [].forEach.call(root.querySelectorAll('.pane'), p => { p.classList.toggle('off', p.dataset.p !== mode); });
 if (cur.city) cur.city.active(mode === 'city');
 tell({ kts3d: mode === 'terrain' ? 'resume' : 'pause' });
 var m = cur.msg[mode]; say(mode, m && m.t, m && m.a, m && m.n);
 if (mode === 'terrain') tools([['parcel', '필지 경계'], ['bld', '3D 건물'], ['fs', '⛶ 전체화면']].map(x => { return '<button data-t="' + x[0] + '"' + (x[0] in cur.opt ? ' aria-pressed="' + cur.opt[x[0]] + '"' : '') + '>' + x[1] + '</button>'; }).join(''));
 else if (mode === 'city' && cur.city) cur.city.tools($('.tools')); else tools('');
 if (cur.p) start();
 }
 function start() {
 var c = cur, p = c.p;
 if (mode === 'sat' && !o.satEl && !c.sat) { if (g.KTSDrone) { c.sat = KTSDrone.view($('[data-p=sat]'), { lat: p.lat, lon: p.lon }); say('sat', ''); } else say('sat', '드론 뷰를 불러오지 못했습니다', ['city']); }
 if (mode === 'city' && !c.cityP) {
  say('city', '건물을 세우고 있습니다…');
  c.cityP = (K.city ? Promise.resolve() : script('/tour/3d/city.js' + V)).then(() => { if (cur === c) return K.city({ el: $('#b3dCity'), root: root, alive: () => { return cur === c; }, p: p, set: set, say: say.bind(null, 'city'), ready: x => { c.city = x; if (cur === c) paint(); else x.destroy(); } }); })
  .catch(() => { if (cur === c) say('city', '이 기기에서 입체 화면을 열 수 없습니다', ['sat', 'drone']); });
 }
 if (mode === 'terrain' && !c.frame) {
  var f = c.frame = mk('iframe'); f.id = 'b3dTerr'; f.title = '고정밀 3D 지도'; f.loading = 'lazy';
  say('terrain', '3D 지도를 받고 있습니다… (처음에는 10초쯤 걸립니다)');
  f.src = '/tour/3d/terrain.html' + V + '&lat=' + p.lat + '&lon=' + p.lon + '&d=' + Math.round(p.diag); $('[data-p=terrain]').appendChild(f);
  c.tm = setTimeout(() => { if (cur === c && !c.tReady) say('terrain', '3D 지도가 응답하지 않습니다 — 네트워크를 확인하거나 아래로 보세요', ['city', 'sat']); }, 12000);
 }
 }
 function onMsg(e) {
 var d = e.data; if (e.origin !== location.origin || !d || !cur || !cur.frame || e.source !== cur.frame.contentWindow) return;
 if (d.kts3d === 'ready') { clearTimeout(cur.tm); cur.tReady = 1; D.tReady = '1'; say('terrain', ''); tell({ kts3d: 'ring', rings: cur.p.ring }); if (mode !== 'terrain') tell({ kts3d: 'pause' }); }
 if (d.kts3d === 'error') { clearTimeout(cur.tm); say('terrain', d.msg === 'key' ? '3D 지도를 열 수 없습니다' : '3D 지도를 열지 못했습니다 — 네트워크를 확인하거나 아래로 보세요', ['city', 'sat']); }
 }
 function drop() { if (!cur) return; clearTimeout(cur.tm); if (cur.sat) cur.sat.destroy(); if (cur.city) cur.city.destroy(); cur = null; }
 function open() {
 var L = loc(), key = JSON.stringify(L); if (!L.q && L.lat == null) return;
 if (cur && cur.key === key && !cur.bad) { paint(); return; }
 var t0 = performance.now(), my = ++seq; drop();
 var c = cur = { key: key, msg: {}, opt: { parcel: true, bld: true } };
 Object.keys(D).forEach(k => { delete D[k]; });
 root.innerHTML = FRAME; root.hidden = false; set('addr', esc(q()) || '—'); all('주소를 찾고 있습니다…');
 /* 536 — 아래 고정 바에 3D 화면이 가리면 드래그가 바(bar)에 먹혀 '안 움직이는' 것처럼 보인다 → 열 때 화면 안으로 데려온다 */
 try {
  setTimeout(() => {
   var st = root.querySelector('.b3dv'); if (!st || root.hidden) return;
   var r = st.getBoundingClientRect(), vh = g.innerHeight || 800;
   if (r.bottom > vh - 40 || r.top < 0) st.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, 350);
 } catch (e) { }
 paint(); if (q()) ls('kts_b3d_last', q());
 requestAnimationFrame(() => { D.frameMs = Math.round(performance.now() - t0); });
 K.ensure(L).then(p => {
  if (my !== seq) return;
  c.p = K.state = p; D.geoCalls = p.rec.geoCalls; D.lat = p.lat; D.lon = p.lon;
  var a = q(); set('addr', esc(a || p.addr) + (main && !main.value.trim() && aux ? ' <small>(매물 ' + esc(aux.id) + ')</small>' : '') + (a && p.addr && p.addr !== a ? '<small>→ ' + esc(p.addr) + '</small>' : ''));
  set('lot', p.area ? num(p.area, 1) + '㎡ (' + num(p.area / 3.305785, 1) + '평) · ' + esc(p.jibun) + (p.jimok ? '(' + esc(p.jimok) + ')' : '') : '필지 미확인');
  set('jiga', p.jiga ? num(p.jiga / 1e4, 1) + '만원/㎡' + (p.gosi ? ' (' + esc(p.gosi) + ')' : '') : '미확인');
  all(); paint();
 }).catch(() => {
  if (my !== seq) return; c.bad = true;
  all('주소를 찾지 못했습니다 — 시·군·동을 함께 넣어 주세요<br><small>예: 서울 동대문구 장안동 310-4 · 포천시 화현면 화현리 산 302-3</small>'); paint();
 });
 }
 function setMode(m) { mode = MODES.indexOf(m) < 0 ? 'sat' : m; ls('kts_b3d_mode', mode); if (o.satEl && mode === 'sat') { paint(); return; } if (main ? q() : true) open(); else paint(); }
 function put(v) { main.value = v; main.dispatchEvent(new Event('input', { bubbles: true })); }
 function full(big) {
 var v = $('.b3dv'); if (!v) return; v.classList.toggle('full', big); var b = $('[data-t=fs]'); if (b) b.textContent = big ? '✕ 닫기' : '⛶ 전체화면';
 try { if (big && v.requestFullscreen) v.requestFullscreen().catch(() => { }); else if (!big && document.fullscreenElement) document.exitFullscreen().catch(() => { }); } catch (e) { }
 }
 function copy(b) {
 var u = o.satEl ? location.href.replace(/([?&])m=[^&]*/, '$1m=' + mode) : location.origin + '/tour/?q=' + E(q()) + '&b3d=' + mode;
 if (o.satEl && !/[?&]m=/.test(u)) u += (u.indexOf('?') < 0 ? '?' : '&') + 'm=' + mode;
 (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject(0)).then(() => { b.textContent = '복사했습니다'; }, () => { g.prompt('아래 주소를 복사해 주세요', u); });
 }
 on(root, 'click', e => {
 var b = e.target.closest('button'); if (!b) return; var t = b.dataset.t;
 if (b.dataset.go) setMode(b.dataset.go); else if (b.className === 'cp') copy(b); else if (t === 'fs') full(!$('.b3dv').classList.contains('full'));
 else if (mode === 'terrain' && t) { cur.opt[t] = !cur.opt[t]; b.setAttribute('aria-pressed', cur.opt[t]); tell({ kts3d: t, show: cur.opt[t] }); }
 });
 on(document, 'keydown', e => { if (e.key === 'Escape' && $('.b3dv.full')) full(false); });
 on(document, 'fullscreenchange', () => { if (!document.fullscreenElement && $('.b3dv.full')) full(false); });
 on(g, 'message', onMsg);
 on(sw, 'click', e => { var b = e.target.closest('button'); if (b && !b.disabled) setMode(b.dataset.m); });
 if (main) {
 var sync = () => {
  if (box.value !== main.value) box.value = main.value; var ok = !!q(), last = ls('kts_b3d_last');
  btn.forEach(b => { b.disabled = !ok; }); o.openBtn.disabled = !ok;
  o.hint.innerHTML = !ok ? '주소를 넣으면 세 가지로 바로 보여 줍니다' + (last ? ' <button>최근: ' + esc(last) + '</button>' : '') : !main.value.trim() ? '매물 ' + esc(aux.id) + ' 주소로 봅니다: ' + esc(aux.addr) : '';
 };
 /* 값은 #taddr 하나 */
 on(box, 'input', () => { put(box.value); });
 on(box, 'keydown', e => { if (e.key === 'Enter') { e.preventDefault(); open(); } });
 on(main, 'input', sync); on(o.openBtn, 'click', open);
 on(o.hint, 'click', e => { if (e.target.closest('button')) { put(ls('kts_b3d_last')); setMode(ls('kts_b3d_mode')); } });
 if (o.pick) on(o.pick, 'change', () => {
  var id = o.pick.value; aux = null; sync(); if (!id) return;
  fetch('/listing/data/listings.json').then(r => { return r.json(); }).then(j => {
  var l = (j.listings || []).filter(x => { return x.id === id; })[0]; if (!l || o.pick.value !== id) return;
  aux = { id: id, addr: String(l.address || '').replace(/\(.*?\)/g, '').trim(), lat: typeof l.lat === 'number' ? l.lat : null, lng: l.lng }; if (!aux.addr) aux = null; sync();
  }).catch(() => { });
 });
 sync();
 }
 D.mode = mode;
 api.setMode = setMode; api.rest = () => { if (cur && cur.city) cur.city.active(false); tell({ kts3d: 'pause' }); }; api.setAddr = v => { if (main) put(v); else o.loc = { q: v }; }; api.state = () => { return K.state; };
 api.destroy = () => { drop(); g.removeEventListener('message', onMsg); root.innerHTML = ''; root.hidden = true; };
 if (o.mode) setMode(o.mode);
 return api;
}
K.mount = mount; K.state = null; g.KTS3D = K;
})(window);
