/* 765 (시야 2027-01-01, 대표님 지시) — 남산 화면의 '땅 고르기' 지도. 면적 그리기(/area/)의 손놀림과 기능을 그대로 옮김.
   한 손가락 이동 · 두 손가락 확대 · 톡 눌러 담기/빼기 · 훑어 담기 · 지적도/위성/일반 · 지번 · 목록 · 모두 담기/비우기 · 안쪽 선
   담는 일은 발급 화면(/kakao/)의 K.hb 한 벌이 맡는다 */
const D = Math.PI / 180, lonX = (l, z) => (l + 180) / 360 * 256 * 2 ** z, latY = (l, z) => { const s = Math.sin(l * D); return (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256 * 2 ** z; }, xLon = (x, z) => x / (256 * 2 ** z) * 360 - 180, yLat = (y, z) => { const n = Math.PI - 2 * Math.PI * y / (256 * 2 ** z); return 180 / Math.PI * Math.atan(.5 * (Math.exp(n) - Math.exp(-n))); };
const FONT = '"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif', n0 = (v) => Math.round(v).toLocaleString('ko-KR'), py = (v) => n0(v / 3.305785), esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';');
const box = (rs) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; rs.forEach((r) => r.forEach((p) => { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); })); return [a, b, c, d]; };
const inside = (rs, x, y) => { let r = false; rs.forEach((g) => { for (let i = 0, j = g.length - 1; i < g.length; j = i++) if ((g[i][1] > y) !== (g[j][1] > y) && x < (g[j][0] - g[i][0]) * (y - g[i][1]) / (g[j][1] - g[i][1]) + g[i][0]) r = !r; }); return r; };
const mid = (rs) => { const o = rs[0] || [[0, 0]]; let a = 0, x = 0, y = 0; for (let i = 0; i < o.length; i++) { const u = o[i], v = o[(i + 1) % o.length], k = (u[0] - o[0][0]) * (v[1] - o[0][1]) - (v[0] - o[0][0]) * (u[1] - o[0][1]); a += k; x += (u[0] + v[0] - 2 * o[0][0]) * k; y += (u[1] + v[1] - 2 * o[0][1]) * k; } return a ? [o[0][0] + x / a / 3, o[0][1] + y / a / 3] : o[0]; };

export function pickMap(root, H, note) {
  const $ = (q) => root.querySelector(q), cv = $('canvas'), g = cv.getContext('2d'), off = document.createElement('canvas'), o = off.getContext('2d');
  let W = 1, Ht = 1, R = 1, V = { x: 0, y: 0, z: 18 }, view = 'line', num = false, inner = true, sweep = false, items = new Map(), on = new Set(), done = [], raf = 0, alive = true, tm = 0, busy = 0; const tiles = new Map();
  const add = (L) => L.forEach((p) => { if (!items.has(p.pnu)) items.set(p.pnu, { pnu: p.pnu, no: p.no, rings: p.rings, b: box(p.rings), c: mid(p.rings) }); });
  const mark = () => { const L = H.shape().list; add(L); on = new Set(L.map((p) => p.pnu)); };
  const org = () => [lonX(V.x, V.z) - W / 2, latY(V.y, V.z) - Ht / 2], at = (X, Y) => { const t = org(); return [xLon(t[0] + X, V.z), yLat(t[1] + Y, V.z)]; };
  const say = (t) => { const e = $('.pm-say'); e.textContent = t; e.hidden = !t; clearTimeout(say.t); if (t) say.t = setTimeout(() => { e.hidden = true; }, 4200); };
  const need = () => { if (!raf) raf = requestAnimationFrame(draw); };

  function draw() {
    raf = 0; if (!alive) return; const t = org(), z = V.z, dark = view === 'sat'; g.setTransform(R, 0, 0, R, 0, 0);
    g.fillStyle = view === 'line' ? '#0b1526' : '#1a2130'; g.fillRect(0, 0, W, Ht);
    if (view !== 'line') { let tz = Math.min(19, Math.ceil(z - .15)), k = 256 * 2 ** (z - tz); for (let x = Math.floor(t[0] / k); x <= (t[0] + W) / k; x++) for (let y = Math.floor(t[1] / k); y <= (t[1] + Ht) / k; y++) { const id = view + tz + '/' + x + '/' + y, im = tiles.get(id); if (im === undefined) { tiles.set(id, null); H.tile(view, tz, x, y).then((m) => { tiles.set(id, m); need(); }); } else if (im) g.drawImage(im, x * k - t[0], y * k - t[1], k + .6, k + .6); } }
    const a = at(0, Ht), b = at(W, 0), vis = []; items.forEach((p) => { if (p.b[2] > a[0] && p.b[0] < b[0] && p.b[3] > a[1] && p.b[1] < b[1]) vis.push(p); });
    const path = (c, p) => { c.beginPath(); p.rings.forEach((r) => { r.forEach((v, i) => { const X = lonX(v[0], z) - t[0], Y = latY(v[1], z) - t[1]; i ? c.lineTo(X, Y) : c.moveTo(X, Y); }); c.closePath(); }); };
    g.lineJoin = 'round'; vis.forEach((p) => { if (on.has(p.pnu)) return; path(g, p); if (view === 'line') { g.fillStyle = 'rgba(255,232,196,.07)'; g.fill('evenodd'); } g.lineWidth = 1.3; g.strokeStyle = view === 'base' ? 'rgba(30,42,66,.7)' : dark ? 'rgba(255,255,255,.88)' : 'rgba(255,224,176,.72)'; g.stroke(); });
    const S = vis.filter((p) => on.has(p.pnu)); S.forEach((p) => { path(g, p); g.fillStyle = view === 'line' ? 'rgba(255,107,0,.5)' : 'rgba(255,107,0,.34)'; g.fill('evenodd'); });
    if (inner) S.forEach((p) => { path(g, p); g.lineWidth = 6; g.strokeStyle = 'rgba(255,255,255,.95)'; g.stroke(); g.lineWidth = 3.4; g.strokeStyle = '#ff6b00'; g.stroke(); });
    else if (S.length) { off.width = cv.width; off.height = cv.height; o.setTransform(R, 0, 0, R, 0, 0); o.lineJoin = 'round'; [[13, '#fff'], [8, '#ff6b00']].forEach((l) => S.forEach((p) => { path(o, p); o.lineWidth = l[0]; o.strokeStyle = l[1]; o.stroke(); })); o.globalCompositeOperation = 'destination-out'; S.forEach((p) => { path(o, p); o.fill('evenodd'); o.lineWidth = 1.2; o.stroke(); }); o.globalCompositeOperation = 'source-over'; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(off, 0, 0); g.setTransform(R, 0, 0, R, 0, 0); }
    /* 지번 — 땅보다 글씨가 크면 쓰지 않는다. 고른 땅은 늘 표시, 좁으면 ✓ 만 */
    g.textAlign = 'center'; g.textBaseline = 'middle'; const put = [], hits = (x, y, w) => put.some((q) => Math.abs(q[0] - x) < (q[2] + w) / 2 && Math.abs(q[1] - y) < 17);
    const pw = (p) => [lonX(p.b[2], z) - lonX(p.b[0], z), latY(p.b[1], z) - latY(p.b[3], z)];
    S.forEach((p) => { const X = lonX(p.c[0], z) - t[0], Y = latY(p.c[1], z) - t[1], [w, h] = pw(p); g.font = `900 13px ${FONT}`; const tx = '✓ ' + p.no, m = g.measureText(tx).width + 12, big = w > m && h > 24, d = big ? m : 18; g.fillStyle = '#ff6b00'; g.beginPath(); g.roundRect(X - d / 2, Y - (big ? 11 : 9), d, big ? 22 : 18, 11); g.fill(); g.fillStyle = '#0b1526'; g.fillText(big ? tx : '✓', X, Y + .5); put.push([X, Y, d]); });
    if (num) vis.forEach((p) => { if (on.has(p.pnu)) return; g.font = `600 11.5px ${FONT}`; const X = lonX(p.c[0], z) - t[0], Y = latY(p.c[1], z) - t[1], [w, h] = pw(p), m = g.measureText(p.no).width; if (w < m + 14 || h < 20 || hits(X, Y, m)) return; put.push([X, Y, m]); g.lineWidth = 3; g.strokeStyle = view === 'base' ? '#fff' : 'rgba(8,14,28,.9)'; g.strokeText(p.no, X, Y); g.fillStyle = view === 'base' ? '#16233d' : '#f0dcb8'; g.fillText(p.no, X, Y); });
  }
  /* 보이는 만큼 땅을 받아 온다 */
  function load(now) {
    clearTimeout(tm); tm = setTimeout(async () => {
      const a = at(0, Ht), b = at(W, 0); if (b[0] - a[0] > .02) { say('조금 더 확대하면 땅이 나와요'); return; } if (done.some((d) => a[0] >= d.minx && a[1] >= d.miny && b[0] <= d.maxx && b[1] <= d.maxy)) return;
      const px = (b[0] - a[0]) * .3, qy = (b[1] - a[1]) * .3, bx = { minx: a[0] - px, miny: a[1] - qy, maxx: b[0] + px, maxy: b[1] + qy }; busy++; root.classList.add('wait'); const L = await H.near(bx); busy--; if (!busy) root.classList.remove('wait'); if (!alive) return; if (L) { done.push(bx); add(L); } else say('땅을 받아 오지 못했어요. 지도를 살짝 움직여 보세요'); need();
    }, now ? 0 : 300);
  }
  const clamp = () => { V.z = Math.max(15, Math.min(21, V.z)); };
  function zoom(z, X, Y) { const p = at(X, Y); V.z = z; clamp(); const t = [lonX(p[0], V.z) - X + W / 2, latY(p[1], V.z) - Y + Ht / 2]; V.x = xLon(t[0], V.z); V.y = yLat(t[1], V.z); need(); load(); }
  function fit(k = 1) { const L = [...on].map((k) => items.get(k)).filter(Boolean); if (!L.length) return; const b = box(L.map((p) => [[p.b[0], p.b[1]], [p.b[2], p.b[3]]])), y = (b[1] + b[3]) / 2, w = Math.max((b[2] - b[0]) * 1.5 * k, 95 / (111320 * Math.cos(y * D))), h = Math.max(b[3] - b[1], 1e-6) * 1.35 * k, H2 = Ht - 190; V.x = (b[0] + b[2]) / 2; V.y = y; V.z = Math.min(Math.log2(W / (w / 360 * 256)), Math.log2(H2 / Math.max(1e-9, latY(y - h / 2, 0) - latY(y + h / 2, 0))), 20.5); clamp(); V.y = yLat(latY(y, V.z) + 5, V.z); need(); load(true); }
  /* 담기·빼기 */
  const find = (X, Y) => { const [x, y] = at(X, Y); let r = null, s = 1e9; items.forEach((p) => { if (x < p.b[0] || x > p.b[2] || y < p.b[1] || y > p.b[3] || !inside(p.rings, x, y)) return; const k = (p.b[2] - p.b[0]) * (p.b[3] - p.b[1]); if (k < s) { s = k; r = p; } }); return r; };
  const flip = (p) => { if (H.pick(p.pnu)) on.add(p.pnu); else on.delete(p.pnu); note = ''; list(); need(); };
  function list() {
    const L = H.list(), P = H.shape().list, n = L.length, sum = L.reduce((a, p) => a + (p.area || 0), 0); $('.pm-t b').textContent = n ? L[0].addr.split(' ').slice(-2).join(' ') + (n > 1 ? ` 외 ${n - 1}필지` : '') : '담은 땅이 없어요'; $('.pm-t span').textContent = note || (n ? `${n0(sum)}㎡ · ${py(sum)}평` : '지도에서 땅을 눌러 담아 주세요');
    $('.pm-n').textContent = n; $('.pm-run').disabled = !n; $('.pm-run').textContent = n > 1 ? `${n}필지 서류 떼기` : '서류 떼기';
    $('.pm-sum').innerHTML = `<b>${n}필지</b> ${n0(sum)}㎡ · <b>${py(sum)}평</b>`;
    $('.pm-list').innerHTML = n ? L.map((p, i) => `<li><button type="button" data-go="${esc(P[i].pnu)}"><b>${esc(p.no)}</b>${p.mok ? `<i>${esc(p.mok)}</i>` : ''}<span>${n0(p.area || 0)}㎡ · ${py(p.area || 0)}평${p.jiga && p.gosi ? `<em>${esc(p.gosi)}년 공시지가 ${n0(p.jiga)}원/㎡</em>` : ''}</span></button><button type="button" data-del="${esc(P[i].pnu)}" aria-label="${esc(p.no)} 빼기">빼기</button></li>`).join('') : '<li class="no">지도에서 땅을 톡 누르면 여기 담겨요</li>';
  }
  const sheet = (v) => { $('.pm-sheet').hidden = !v; $('.pm-cnt').setAttribute('aria-expanded', String(v)); };
  /* 손놀림 */
  const T = new Map(); let g0 = null, moved = 0, mode = null, last = null;
  const brush = (X, Y) => { const p = find(X, Y); if (!p) return; if (mode === null) mode = !on.has(p.pnu); if (on.has(p.pnu) !== mode) flip(p); };
  const two = () => { const [a, b] = [...T.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; }, xy = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.onpointerdown = (e) => { sheet(false); try { cv.setPointerCapture(e.pointerId); } catch (x) { } T.set(e.pointerId, xy(e)); if (T.size === 1) { moved = 0; mode = null; last = xy(e); if (sweep) brush(...last); } else if (T.size === 2) { moved = 99; const k = two(); g0 = { ...k, z: V.z }; } };
  cv.onpointermove = (e) => { if (!T.has(e.pointerId)) return; const p = xy(e), q = T.get(e.pointerId); T.set(e.pointerId, p);
    if (T.size === 2 && g0) { const k = two(), a = at(g0.x, g0.y); V.z = g0.z + Math.log2(k.d / Math.max(12, g0.d)); clamp(); V.x = xLon(lonX(a[0], V.z) - k.x + W / 2, V.z); V.y = yLat(latY(a[1], V.z) - k.y + Ht / 2, V.z); g0.x = k.x; g0.y = k.y; need(); load(); return; }
    if (T.size !== 1) return; const dx = p[0] - q[0], dy = p[1] - q[1]; moved += Math.abs(dx) + Math.abs(dy);
    if (sweep) { const n = Math.max(1, Math.ceil(Math.hypot(p[0] - last[0], p[1] - last[1]) / 6)); for (let i = 1; i <= n; i++) brush(last[0] + (p[0] - last[0]) * i / n, last[1] + (p[1] - last[1]) * i / n); last = p; return; }
    if (moved < 10) return; V.x = xLon(lonX(V.x, V.z) - dx, V.z); V.y = yLat(latY(V.y, V.z) - dy, V.z); need(); load(); };
  const up = (e) => { if (!T.has(e.pointerId)) return; T.delete(e.pointerId); if (T.size) { g0 = null; return; } g0 = null; if (e.type === 'pointerup' && !sweep && moved < 10) { const p = find(...last); if (p) flip(p); else say(busy ? '땅을 받는 중이에요' : '그 자리에 땅이 없어요. 조금 확대해 보세요'); } mode = null; }; cv.onpointerup = cv.onpointercancel = up;
  cv.onwheel = (e) => { e.preventDefault(); zoom(V.z - e.deltaY * (e.ctrlKey ? .01 : .0022), ...xy(e)); };
  const size = () => { const r = root.getBoundingClientRect(); if (!r.width) return; W = r.width; Ht = r.height; R = Math.min(devicePixelRatio || 1, 2); cv.width = W * R; cv.height = Ht * R; need(); load(); };
  const press = (b, v) => b.setAttribute('aria-pressed', String(v));
  let finish; const out = new Promise((ok) => { finish = ok; });
  root.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const a = b.dataset;
    if (a.v) { view = a.v; root.querySelectorAll('[data-v]').forEach((x) => press(x, x === b)); need(); }
    else if (a.go) { const p = items.get(a.go); if (p) { V.x = p.c[0]; V.y = p.c[1]; sheet(false); need(); load(); } } else if (a.del) { const p = items.get(a.del); if (p) flip(p); }
    else switch (a.a) {
      case 'in': zoom(V.z + .7, W / 2, Ht / 2); break; case 'out': zoom(V.z - .7, W / 2, Ht / 2); break; case 'fit': fit(); break;
      case 'num': num = !num; press(b, num); need(); break; case 'inner': inner = !inner; press(b, !inner); need(); break;
      case 'sweep': sweep = !sweep; press(b, sweep); say(sweep ? '손가락으로 쓱 훑으면 담겨요. 옮길 때는 두 손가락으로' : ''); break;
      case 'list': sheet($('.pm-sheet').hidden); break;
      case 'all': { const p0 = at(0, 60), p1 = at(W, Ht - 90), L = [...items.values()].filter((p) => !on.has(p.pnu) && p.c[0] > p0[0] && p.c[0] < p1[0] && p.c[1] < p0[1] && p.c[1] > p1[1]); if (on.size + L.length > 100) { say('한 번에 100필지까지예요. 조금 더 확대해 주세요'); break; } L.forEach((p) => { if (H.pick(p.pnu)) on.add(p.pnu); }); note = ''; list(); need(); break; }
      case 'none': [...on].forEach((k) => { H.pick(k); }); mark(); note = ''; list(); need(); break;
      case 'back': finish(false); break; case 'run': finish(true); break; } };
  root.hidden = false; root.querySelectorAll('[data-v]').forEach((x) => press(x, x.dataset.v === 'line')); ['num', 'inner', 'sweep'].forEach((k) => press($(`[data-a=${k}]`), false)); sheet(false); mark(); list(); size(); fit(on.size > 1 ? 1 : 2.1); requestAnimationFrame(() => root.classList.add('on')); addEventListener('resize', size); const tick = setInterval(list, 1200);
  out.then(() => { alive = false; clearInterval(tick); clearTimeout(tm); removeEventListener('resize', size); root.classList.remove('on'); setTimeout(() => { root.hidden = true; }, 420); });
  return { out, at: (pnu) => { const p = items.get(pnu), t = org(); return p && [lonX(p.c[0], V.z) - t[0], latY(p.c[1], V.z) - t[1]]; }, get view() { return { ...V, on: on.size, items: items.size }; } };
}
