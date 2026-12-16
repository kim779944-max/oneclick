/* 028 — 도심 3D 건물. 공공 공간정보 LT_C_BLDGINFO 외곽선·높이 + 건축물대장 층별개요. 높이는 받은 값만, 없으면 층수×3.3m '추정'. */
(function (g) {
  'use strict';
  var K = g.KTS3D, L = K.lib, esc = L.esc, num = L.num;
  var DG = 'https://apis.data.go.kr/1613000/BldRgstHubService/', DG_DEF = '0d89734b150bc7aa2fea54bfb25c64a1e5119fc2345dab1f047c39b84b810a3c';   /* gongbu 와 같은 내장 키 */
  var USE = { live: ['주거', 0x69db7c], shop: ['근생', 0xffa347], biz: ['업무', 0x4dabf7], etc: ['기타', 0x8b9bb4] };
  var USE2 = { '01': '단독주택', '02': '공동주택', '03': '제1종근린생활시설', '04': '제2종근린생활시설', '05': '문화및집회시설', '07': '판매시설', '09': '의료시설', '10': '교육연구시설', '13': '운동시설', '14': '업무시설', '15': '숙박시설', '17': '공장', '18': '창고시설', '20': '자동차관련시설' };
  var FACADE = ['원본', '커튼월', '석재', '메탈'], LV = 3.3, RAD = Math.PI / 180;
  function kind(cd) { var c = String(cd || '').slice(0, 2); return c === '01' || c === '02' ? 'live' : c === '03' || c === '04' ? 'shop' : c === '14' ? 'biz' : 'etc'; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function ymd(s) { s = String(s || '').trim(); return /^\d{8}$/.test(s) ? s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6) : ''; }

  /* ---------- 건축물대장 ---------- */
  function dgKey() { var v = null; try { v = localStorage.getItem('kts_gongbu_dg'); } catch (e) { } if (v == null) return DG_DEF; v = v.trim(); return /^[A-Za-z0-9%._~+\/=\-]{30,}$/.test(v) ? v : ''; }
  function dg(path, pnu, rows, page) {
    var k = dgKey(); if (!k) return Promise.reject(new Error('nokey'));
    var u = DG + path + '?serviceKey=' + (k.indexOf('%') >= 0 ? k : encodeURIComponent(k)) + '&sigunguCd=' + pnu.slice(0, 5) + '&bjdongCd=' + pnu.slice(5, 10) + '&platGbCd=' + (pnu.charAt(10) === '2' ? 1 : 0) +
      '&bun=' + pnu.slice(11, 15) + '&ji=' + pnu.slice(15, 19) + '&_type=json&numOfRows=' + rows + '&pageNo=' + page, wait = [700, 1600];
    function go(n) {
      var ac = new AbortController(), t = setTimeout(function () { ac.abort(); }, 12000);
      return fetch(u, { headers: { Accept: 'application/json' }, cache: 'no-store', signal: ac.signal }).then(function (r) { return r.json(); }).then(function (j) {
        clearTimeout(t); var b = j.response && j.response.body, h = (j.response && j.response.header) || {};
        if (!b || (h.resultCode && !/^0+$/.test(h.resultCode))) throw new Error('dg');
        var it = (b.items && b.items.item) || []; return { items: Array.isArray(it) ? it : [it], total: +b.totalCount || 0 };
      }).catch(function (e) { clearTimeout(t); if (n >= 2) throw e; return new Promise(function (ok) { setTimeout(ok, wait[n]); }).then(function () { return go(n + 1); }); });
    }
    return go(0);
  }
  function register(pnu) {
    if (!/^\d{19}$/.test(pnu || '')) return Promise.reject(new Error('pnu'));
    function pages(n, acc) { return dg('getBrFlrOulnInfo', pnu, 60, n).then(function (r) { acc = acc.concat(r.items); return r.items.length < 60 || acc.length >= r.total || n >= 3 ? acc : pages(n + 1, acc); }); }
    return Promise.all([dg('getBrTitleInfo', pnu, 100, 1), pages(1, []).catch(function () { return []; })]).then(function (r) { return { titles: r[0].items, rows: r[1] }; });
  }
  /* 한 층에 행이 여럿이면 합친다: 면적=합, 주용도=가장 넓은 행 */
  function floorsOf(rows) {
    var m = {};
    rows.forEach(function (r) {
      var gb = String(r.flrGbCd), no = Math.abs(parseInt(r.flrNo, 10)) || 0; if ((gb !== '10' && gb !== '20') || !no) return;
      var k = gb === '10' ? -no : no, f = m[k] || (m[k] = { no: k, area: 0, rows: [] }); f.area += +r.area || 0; f.rows.push(r);
    });
    return Object.keys(m).map(function (k) {
      var f = m[k]; f.rows.sort(function (a, b) { return (+b.area || 0) - (+a.area || 0); });
      f.cd = f.rows[0].mainPurpsCd; f.use = f.rows[0].mainPurpsCdNm || '미상';
      f.memo = f.rows.length > 1 ? f.rows.map(function (r) { return (r.mainPurpsCdNm || '미상') + ' ' + (+r.area || 0); }).join(' + ') : String(f.rows[0].etcPurps || '').trim();
      return f;
    }).sort(function (a, b) { return (a.no < 0) !== (b.no < 0) ? b.no - a.no : Math.abs(a.no) - Math.abs(b.no); });
  }
  function three() {
    return g.__KTS_THREE ? Promise.resolve(g.__KTS_THREE) : import('/shared/three.module.min.js').catch(function () { if (g.KTSTour) return g.KTSTour.loadThree(); throw new Error('three'); });
  }
  function inRing(x, y, r) { var c = false; for (var i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; }

  /* o: {el, root:#b3d, p:필지, set(칸,html), say(글,버튼,작게), ready(판)} */
  K.city = function (o) {
    var el = o.el, D = o.root.dataset, p = o.p, test = document.createElement('canvas');
    if (!(test.getContext('webgl2') || test.getContext('webgl'))) { D.webgl = '0'; return Promise.reject(new Error('webgl')); }
    var dA = 250 / 111132, dO = 250 / (111320 * Math.cos(p.lat * RAD)), fail = false;
    var B = Promise.all([
      L.features('LT_C_BLDGINFO', 'POINT(' + p.lon + ' ' + p.lat + ')', 5),
      L.features('LT_C_BLDGINFO', 'BOX(' + [p.lon - dO, p.lat - dA, p.lon + dO, p.lat + dA].join(',') + ')', 1000)
    ]).catch(function () { fail = true; return [[], []]; });
    return Promise.all([three(), B]).then(function (r) { if (o.alive()) build(r[0], r[1][0], r[1][1]); });

    function build(T, hit, all) {
      var c0 = p.mid || [p.lon, p.lat], mx = 111320 * Math.cos(c0[1] * RAD), i;
      function xz(v) { return [(v[0] - c0[0]) * mx, -(v[1] - c0[1]) * 111132]; }
      function open1(r) { r = r.map(xz); var a = r[0], b = r[r.length - 1]; if (a[0] === b[0] && a[1] === b[1]) r.pop(); return r; }
      function shapes(gm) { return L.polys(gm).map(function (q) { return q.map(open1).filter(function (r) { return r.length > 2; }); }).filter(function (q) { return q.length; }); }
      function hOf(q) { var h = +q.height || 0, n = +q.grnd_flr || 0; return h > 0 ? { h: h, real: true } : n > 0 ? { h: n * LV, real: false } : { h: 6, real: false, none: true }; }

      /* ---------- 어느 건물인가 — 점을 품은 건물, 없으면 중심이 필지 안에 있는 가장 큰 건물 ---------- */
      var tgt = hit[0] || null, tiny = false;
      if (!tgt && p.ring.length) {
        tgt = all.filter(function (f) {
          var q = L.polys(f.geometry)[0]; if (!q) return false; var s = [0, 0]; q[0].forEach(function (v) { s[0] += v[0] / q[0].length; s[1] += v[1] / q[0].length; });
          return p.ring.some(function (r) { return inRing(s[0], s[1], r[0]); });
        }).sort(function (a, b) { return (+b.properties.archarea || 0) - (+a.properties.archarea || 0); })[0] || null;
        /* 넓은 임야 속 작은 건물(필지의 5% 미만)은 '대상'으로 세우지 않는다 */
        if (tgt) { var fa = 0; L.polys(tgt.geometry)[0][0].forEach(function (v, i, r) { var a = xz(v), b = xz(r[(i + 1) % r.length]); fa += a[0] * b[1] - b[0] * a[1]; }); if (Math.abs(fa / 2) < p.area * 0.05) { tgt = null; tiny = true; } }
      }
      var tid = tgt && tgt.id, real = 0;
      if (tgt && !all.some(function (f) { return f.id === tid; })) all = all.concat([tgt]);
      var list = all.map(function (f) { var h = hOf(f.properties); if (h.real) real++; return { f: f, q: f.properties, h: h, k: kind(f.properties.usability) }; });
      D.bld = all.length; D.bldReal = real; D.bldEst = all.length - real;
      o.set('legend', ['shop', 'biz', 'live', 'etc'].map(function (k) { return '<i style="background:#' + USE[k][1].toString(16) + '"></i>' + USE[k][0]; }).join(' ') + ' · 실측 ' + real + '동 · <b>추정 ' + (all.length - real) + '동</b> (높이 미기재는 층수×3.3m)');

      var ren; try { ren = new T.WebGLRenderer({ antialias: true }); } catch (e) { D.webgl = '0'; throw e; }
      D.webgl = '1'; ren.setPixelRatio(Math.min(g.innerWidth <= 480 ? 1.5 : 2, g.devicePixelRatio || 1)); el.appendChild(ren.domElement);
      var tagBox = document.createElement('div'); tagBox.className = 'tags'; el.appendChild(tagBox);
      var tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; el.appendChild(tip);
      var sc = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, 1, 8000); sc.background = new T.Color(0x0b1526);
      /* three r155+ 는 물리 단위 조명이라 지시서 값(0.9)에 π 를 곱해야 같은 밝기다 */
      sc.add(new T.HemisphereLight(0xdfe9ff, 0x0b1526, 0.9 * Math.PI));
      var sun = new T.DirectionalLight(0xffffff, 0.5 * Math.PI); sun.position.set(-300, 420, 300); sc.add(sun);
      var pg = new T.PlaneGeometry(2400, 2400); pg.rotateX(-Math.PI / 2);
      var ground = new T.Mesh(pg, new T.MeshBasicMaterial({ color: 0x0e1a2e })); ground.position.y = -0.4; sc.add(ground);
      var grid = new T.GridHelper(1200, 60, 0x16233a, 0x16233a); grid.position.y = -0.2; sc.add(grid);

      /* 외곽선 압출 → {w:벽, r:지붕} 각각 {p:좌표, u:uv(미터)} */
      function prism(qs, h) {
        var W = { p: [], u: [] }, F = { p: [], u: [] };
        qs.forEach(function (q) {
          q.forEach(function (r) {
            var s = 0;
            r.forEach(function (a, i) {
              var b = r[(i + 1) % r.length], e = s + Math.hypot(b[0] - a[0], b[1] - a[1]);
              W.p.push(a[0], 0, a[1], b[0], 0, b[1], b[0], h, b[1], a[0], 0, a[1], b[0], h, b[1], a[0], h, a[1]); W.u.push(s, 0, e, 0, e, h, s, 0, e, h, s, h); s = e;
            });
          });
          var v = q.map(function (r) { return r.map(function (t) { return new T.Vector2(t[0], t[1]); }); });
          /* triangulateShape 는 바깥 링이 시계 반대, 구멍이 시계 방향이어야 한다 */
          v.forEach(function (r, i) { if (T.ShapeUtils.isClockWise(r) === (i === 0)) r.reverse(); });
          var flat = [].concat.apply([], v);
          T.ShapeUtils.triangulateShape(v[0], v.slice(1)).forEach(function (t) { [t[0], t[2], t[1]].forEach(function (k) { F.p.push(flat[k].x, h, flat[k].y); F.u.push(flat[k].x, flat[k].y); }); });
        });
        return { w: W, r: F };
      }
      function geo(pos, uv, col) { var G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); if (uv) G.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); if (col) G.setAttribute('color', new T.Float32BufferAttribute(col, 3)); G.computeVertexNormals(); return G; }

      /* ---------- 주변 건물 전체 = 메시 1개(1 draw call) ---------- */
      var pos = [], col = [], span = [], C = new T.Color(), near = null;
      function add(a) { for (var i = 0; i < a.length; i += 3) { pos.push(a[i], a[i + 1], a[i + 2]); col.push(C.r, C.g, C.b); } }
      list.forEach(function (b) {
        if (b.f.id === tid) return; var O = prism(shapes(b.f.geometry), b.h.h);
        C.setHex(USE[b.k][1]); add(O.w.p); C.multiplyScalar(0.8); add(O.r.p); span.push({ end: pos.length / 9, b: b });
      });
      if (pos.length) { near = new T.Mesh(geo(pos, null, col), new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })); sc.add(near); }

      /* 바닥 띠 — 선 두께를 미터로 준다(카메라가 멀면 두껍게) */
      function band(rs, y, top) {
        var m = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ color: 0xffa347, side: T.DoubleSide, depthTest: !top, transparent: !!top })); if (top) m.renderOrder = 9;
        m.frustumCulled = false;
        m.fit = function (w) {
          var P = []; w /= 2;
          rs.forEach(function (r) {
            r.forEach(function (a, i) {
              var b = r[(i + 1) % r.length], dx = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dx, dz) || 1; dx *= w / d; dz *= w / d;
              var q = [[a[0] - dx - dz, y, a[1] - dz + dx], [a[0] - dx + dz, y, a[1] - dz - dx], [b[0] + dx + dz, y, b[1] + dz - dx], [b[0] + dx - dz, y, b[1] + dz + dx]];
              [0, 1, 2, 0, 2, 3].forEach(function (k) { P.push(q[k][0], q[k][1], q[k][2]); });
            });
          });
          m.geometry.setAttribute('position', new T.Float32BufferAttribute(P, 3));
        };
        return m;
      }
      var lot = new T.Group(), bands = [], lr = []; sc.add(lot);
      shapes({ type: 'MultiPolygon', coordinates: p.ring }).forEach(function (s) {
        lr = lr.concat(s); lot.add(new T.Mesh(geo(prism([s], 0.05).r.p), new T.MeshBasicMaterial({ color: 0x132a4e, transparent: true, opacity: 0.75, side: T.DoubleSide })));
      });
      if (lr.length) { var lb = band(lr, 1.2, true); lb.k = 0.5; lot.add(lb); bands.push(lb); }
      var dot = new T.Mesh(new T.SphereGeometry(1.2, 16, 12), new T.MeshBasicMaterial({ color: 0xffa347, depthTest: false, transparent: true })); dot.position.y = 1.5; dot.renderOrder = 10; lot.add(dot);

      /* ---------- 대상 건물: 층마다 메시 1개 ---------- */
      var tg = new T.Group(), slabs = [], TX = {}, fac = 0, open = false, sel = null, H = 0, tags = []; sc.add(tg); D.facade = '0';
      var tq = tgt && tgt.properties, tsh = tgt ? shapes(tgt.geometry) : [], tmid = [0, 0], trad = 10;
      if (tsh.length) {
        var rim = tsh[0][0]; rim.forEach(function (v) { tmid[0] += v[0] / rim.length; tmid[1] += v[1] / rim.length; });
        tsh.forEach(function (q) { q[0].forEach(function (v) { trad = Math.max(trad, Math.hypot(v[0] - tmid[0], v[1] - tmid[1])); }); });
        var tb = band([].concat.apply([], tsh), 0.3); tb.k = 1; tg.add(tb); bands.push(tb);
      }
      function tex(i) {   /* 파사드 무늬 4종 — 캔버스 256, 한 번만 그린다. 세로 한 장 = 한 층 */
        if (TX[i]) return TX[i]; var c = document.createElement('canvas'), x = c.getContext('2d'), k, j; c.width = c.height = 256;
        x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256);
        if (i === 0) { x.fillStyle = '#cfd5de'; x.fillRect(0, 84, 256, 88); }
        if (i === 1) { x.fillStyle = '#c3dfee'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#fff'; for (k = 0; k < 4; k++) x.fillRect(k * 64, 0, 5, 256); x.fillRect(0, 0, 256, 8); x.fillStyle = '#6f9bb0'; x.fillRect(0, 196, 256, 10); }
        if (i === 2) { x.strokeStyle = '#b3a991'; x.lineWidth = 2; for (j = 0; j < 8; j++) for (k = -1; k < 4; k++) x.strokeRect(k * 64 + (j % 2 ? 32 : 0), j * 32, 64, 32); x.fillStyle = '#5d6b7c'; for (k = 0; k < 2; k++) x.fillRect(k * 128 + 24, 68, 80, 110); }
        if (i === 3) { x.fillStyle = '#e6ebf2'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#141d2b'; x.fillRect(0, 76, 256, 96); x.fillStyle = '#9fb0c6'; for (k = 0; k < 4; k++) x.fillRect(k * 64, 76, 4, 96); }
        var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = Math.min(8, ren.capabilities.getMaxAnisotropy()); return (TX[i] = t);
      }
      /* uv 를 '폭 m / 무늬 폭', '층 높이 비율'로 다시 깔아 텍스처는 복제 없이 하나를 같이 쓴다 */
      var TW = [4, 6, 4.8, 6];
      function skin(s) {
        var uv = s.m.geometry.attributes.uv, n = s.wall; for (var i = 0; i < n; i++) uv.setXY(i, s.uv[i * 2] / TW[fac], s.uv[i * 2 + 1] / s.fh); uv.needsUpdate = true;
        var base = new T.Color([USE[kind(s.f.cd)][1], 0x9fd0e8, 0xded5c4, 0x5a6c86][fac]), q = [{ roughness: 0.9 }, { metalness: 0.15, roughness: 0.12, transparent: true, opacity: 0.72 }, { roughness: 0.85 }, { metalness: 0.55, roughness: 0.35 }][fac];
        if (s.m.material) s.m.material.forEach(function (x) { x.dispose(); });
        s.m.material = [new T.MeshStandardMaterial(Object.assign({ color: base, map: tex(fac), side: T.DoubleSide }, q)), new T.MeshStandardMaterial({ color: base.clone().multiplyScalar(0.8), roughness: 0.9, side: T.DoubleSide })];
        if (s.f.no === sel) s.m.material.forEach(function (x) { x.color.setHex(0xff8a33); x.emissive.setHex(0xff6b00); x.emissiveIntensity = 0.45; x.opacity = 1; });
      }
      function paint() { slabs.forEach(skin); }
      function spread() {
        var gap = open ? 1.2 : 0, many = slabs.length > 8;
        slabs.forEach(function (s, i) { var y = i * (s.fh + gap); s.m.position.y = s.line.position.y = y; s.y = y + s.fh / 2; });
        tagBox.innerHTML = open ? slabs.map(function (s, i) { return many && i % 3 && i !== slabs.length - 1 ? '' : '<span data-i="' + i + '">' + s.f.no + 'F</span>'; }).join('') : '';
        tags = [].slice.call(tagBox.children);
      }
      function pick(no, from) {
        sel = sel === no && !from ? null : no; paint(); D.sel = sel == null ? '' : sel;
        [].forEach.call(o.root.querySelectorAll('[data-flr]'), function (r) { var on = r.dataset.flr === String(sel), bx = r.closest('.flr'); r.classList.toggle('on', on); if (on && from && bx) bx.scrollTop = r.offsetTop - bx.clientHeight / 2; });
      }
      function stand(title, fl, noReg) {
        slabs.forEach(function (s) { tg.remove(s.m); tg.remove(s.line); s.m.geometry.dispose(); s.line.geometry.dispose(); s.line.material.dispose(); s.m.material.forEach(function (x) { x.dispose(); }); }); slabs = []; sel = null;
        var t = title || {}, up = fl.filter(function (f) { return f.no > 0; }), dn = fl.filter(function (f) { return f.no < 0; }), h = hOf(tq), by = {};
        var cnt = +t.grndFlrCnt || +tq.grnd_flr || up.length || 1, th = +t.heit > 0 ? +t.heit : h.real ? h.h : cnt * LV, isReal = +t.heit > 0 || h.real, fh = th / cnt; H = th;
        if (!isReal && !(+t.grndFlrCnt || +tq.grnd_flr || up.length)) { th = h.h; fh = th; H = th; }
        var nm = USE2[String(tq.usability || '').slice(0, 2)] || '용도 미상'; up.forEach(function (f) { by[f.no] = f; });
        for (var i = 1; i <= cnt; i++) {
          var f = by[i] || { no: i, cd: tq.usability || t.mainPurpsCd || '', use: nm, area: 0, memo: '', guess: true }, O = prism(tsh, Math.max(0.5, fh - 0.08));
          var G = geo(O.w.p.concat(O.r.p), O.w.u.concat(O.r.u)), n = O.w.p.length / 3; G.addGroup(0, n, 0); G.addGroup(n, O.r.p.length / 3, 1);
          var ep = []; tsh.forEach(function (q) { q.forEach(function (r) { r.forEach(function (a, j) { var b = r[(j + 1) % r.length]; ep.push(a[0], fh - 0.04, a[1], b[0], fh - 0.04, b[1]); }); }); });
          var s = { m: new T.Mesh(G), line: new T.LineSegments(geo(ep), new T.LineBasicMaterial({ color: i === cnt ? 0xffa347 : 0x0b1526 })), f: f, fh: fh, wall: n, uv: O.w.u };
          s.m.material = null; s.m.userData.flr = i; skin(s); tg.add(s.m); tg.add(s.line); slabs.push(s);
        }
        spread(); D.tgtH = String(+th.toFixed(1));
        var und = dn.length || +t.ugrndFlrCnt || +tq.ugrnd_flr || 0; D.floors = cnt + '/' + (cnt + und);
        var ta = +t.totArea || +tq.totalarea, vl = +t.vlRat || +tq.vl_rat, bc = +t.bcRat || +tq.bc_rat, dt = ymd(t.useAprDay || tq.useapr_day);
        var bits = [esc(t.mainPurpsCdNm || nm), t.strctCdNm && esc(t.strctCdNm), (und ? '지하' + und + '/' : '') + '지상' + cnt, '높이 ' + num(th, 1) + 'm <em>' + (isReal ? '실측' : '추정') + '</em>'].filter(Boolean);
        var more = [ta && '연면적 ' + num(ta, 2) + '㎡', vl && '용적률 ' + vl + '%', bc && '건폐율 ' + bc + '%', dt && '준공 ' + dt, +t.rideUseElvtCnt && '승강기 ' + t.rideUseElvtCnt + '대'].filter(Boolean);
        o.set('bld', bits.join(' · ') + (more.length ? '<small>' + more.join(' · ') + '</small>' : ''));
        o.set('floors', (noReg ? '<p class="warn">건축물대장 미확인 — 층수만으로 나눈 화면입니다</p>' : '') + '<div class="flr"><table><thead><tr><th>층</th><th>주용도</th><th>면적(㎡)</th><th>비고</th></tr></thead><tbody>' + slabs.map(function (s) { return s.f; }).concat(dn).map(function (f) {
          return '<tr data-flr="' + f.no + '"' + (f.no > 0 ? ' tabindex="0"' : ' class="und"') + '><td>' + (f.no > 0 ? f.no + 'F' : '지하' + -f.no) + '</td><td>' + esc(f.use) + '</td><td>' + (f.area ? num(f.area, 2) : '—') + '</td><td>' + esc(f.memo || (f.guess ? '미확인' : '')) + '</td></tr>';
        }).join('') + '</tbody></table></div><p class="memo">층고는 건물 전체 높이를 층수로 나눈 값(추정) · 층을 누르면 서로 강조됩니다</p>');
      }

      /* ---------- 카메라·손가락 (drone3d 와 같은 규칙) ---------- */
      var R0 = Math.max(120, p.diag * 2), r = R0, az = 0, auto = true, wide = false, on = true, seen = true, dead = false, raf = 0, last = 0, fr = 0, ft = 0, wNow = 0;
      var rmax = Math.max(R0 * 6, 780), ptr = {}, pin = 0, r1 = r, moved = 0;
      function zoom(v) { r = clamp(v, R0 * 0.4, rmax); }
      function dist() { var k = Object.keys(ptr); return Math.hypot(ptr[k[0]].x - ptr[k[1]].x, ptr[k[0]].y - ptr[k[1]].y) || 1; }
      function rebase() { if (Object.keys(ptr).length === 2) { pin = dist(); r1 = r; } else pin = 0; }
      function down(id, x, y) { if (!Object.keys(ptr).length) moved = 0; ptr[id] = { x: x, y: y }; rebase(); if (pin) moved = 99; }
      function move(id, x, y) {
        var a = ptr[id]; if (!a) return; var dx = x - a.x; moved += Math.abs(dx) + Math.abs(y - a.y); a.x = x; a.y = y;
        if (pin) zoom(r1 * pin / dist()); else if (Object.keys(ptr).length === 1) az -= dx * 0.35;   /* 세로 성분은 버린다 — 내려보는 각 50° 고정 */
      }
      function upAt(id, x, y) { var had = ptr[id]; delete ptr[id]; rebase(); if (had && moved < 8 && !Object.keys(ptr).length) tap(x, y); }
      function each(e, f) { [].forEach.call(e.changedTouches, function (t) { f('f' + t.identifier, t.clientX, t.clientY); }); }
      el.addEventListener('touchstart', function (e) { each(e, down); }, { passive: true });
      el.addEventListener('touchmove', function (e) { e.preventDefault(); each(e, move); }, { passive: false });
      el.addEventListener('touchend', function (e) { each(e, upAt); });
      el.addEventListener('touchcancel', function () { ptr = {}; pin = 0; });
      el.addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch') return; down('m', e.clientX, e.clientY); try { el.setPointerCapture(e.pointerId); } catch (x) { } });
      el.addEventListener('pointermove', function (e) { if (e.pointerType !== 'touch') move('m', e.clientX, e.clientY); });
      el.addEventListener('pointerup', function (e) { if (e.pointerType !== 'touch') upAt('m', e.clientX, e.clientY); });
      el.addEventListener('pointercancel', function () { delete ptr.m; rebase(); });
      el.addEventListener('wheel', function (e) { e.preventDefault(); zoom(r * (e.deltaY > 0 ? 1.1 : 0.9)); }, { passive: false });
      var ray = new T.Raycaster(), tipT = 0;
      function tap(x, y) {
        var b = el.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((x - b.left) / b.width * 2 - 1, 1 - (y - b.top) / b.height * 2), cam);
        var h = ray.intersectObjects(slabs.map(function (s) { return s.m; }).concat(near || []), false)[0]; tip.hidden = true; if (!h) return;
        if (h.object.userData.flr) { pick(h.object.userData.flr, true); return; }
        var s = span.filter(function (s) { return h.faceIndex < s.end; })[0]; if (!s) return; var q = s.b.q, w = s.b.h;
        tip.innerHTML = '<b>' + esc(q.bld_nm || q.dong_nm || '건물') + '</b><br>' + esc(USE2[String(q.usability || '').slice(0, 2)] || (q.usability ? '기타(' + q.usability + ')' : '용도 미상')) + ' · ' + (+q.grnd_flr ? '지상 ' + q.grnd_flr + '층 · ' : '') + num(w.h, 1) + 'm ' + (w.real ? '실측' : w.none ? '추정(층수 미상)' : '추정');
        tip.hidden = false; clearTimeout(tipT); tipT = setTimeout(function () { tip.hidden = true; }, 4000);
      }
      function rowTap(e) { var t = e.target.closest('[data-flr]'); if (t && +t.dataset.flr > 0 && on) pick(+t.dataset.flr); }
      function rowKey(e) { if (e.key === 'Enter') rowTap(e); }
      o.root.addEventListener('click', rowTap); o.root.addEventListener('keydown', rowKey);
      function size() { var w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; ren.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }
      var ro = new ResizeObserver(size), io = new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; run(); }); ro.observe(el); io.observe(el); size();
      function run() { if (on && seen && !dead) { if (!raf) { last = ft = performance.now(); fr = 0; raf = requestAnimationFrame(loop); } } else { cancelAnimationFrame(raf); raf = 0; } }
      var vec = new T.Vector3();
      function loop(now) {
        raf = requestAnimationFrame(loop); var dt = clamp((now - last) / 1000, 0, 0.1); last = now; if (auto) az += 6 * dt; az = ((az % 360) + 360) % 360;
        var A = az * RAD, E = 50 * RAD, cy = H * 0.4; cam.position.set(r * Math.cos(E) * Math.sin(A), cy + r * Math.sin(E), r * Math.cos(E) * Math.cos(A)); cam.lookAt(0, cy, 0);
        var w = clamp(r * 0.008, 1, 3); if (Math.abs(w - wNow) > w * 0.12) { wNow = w; bands.forEach(function (b) { b.fit(b.k === 1 ? Math.max(1.5, w) : w * b.k); }); }
        ren.render(sc, cam); fr++;
        tags.forEach(function (t) { var s = slabs[+t.dataset.i]; vec.set(tmid[0] + trad * Math.cos(A), s.y, tmid[1] - trad * Math.sin(A)).project(cam); t.style.transform = 'translate(' + ((vec.x + 1) / 2 * el.clientWidth).toFixed(1) + 'px,' + ((1 - vec.y) / 2 * el.clientHeight - 8).toFixed(1) + 'px)'; });
        D.az = az.toFixed(1); D.elv = '50.0'; D.dist = r.toFixed(1); if (D.ready !== '1') { D.ready = '1'; D.calls = ren.info.render.calls; }
        if (now - ft >= 1000) { D.fps = Math.round(fr * 1000 / (now - ft)); fr = 0; ft = now; }
      }
      function tools(box) {
        box.innerHTML = '<div class="seg4">' + FACADE.map(function (n, i) { return '<button type="button" data-f="' + i + '" aria-pressed="' + (i === fac) + '"' + (tgt ? '' : ' disabled') + '>' + n + '</button>'; }).join('') + '</div>' +
          [['ex', '층 분해', open], ['lot', '필지 경계', lot.visible], ['auto', '자동 회전', auto], ['wide', '반경 250m', wide]].map(function (b) { return '<button type="button" data-c="' + b[0] + '" aria-pressed="' + b[2] + '"' + (b[0] === 'ex' && !tgt ? ' disabled' : '') + '>' + b[1] + '</button>'; }).join('') + '<button type="button" data-t="fs">⛶ 전체화면</button>';
      }
      function act(e) {
        var b = e.target.closest('.tools button'); if (!b || !on) return; var c = b.dataset.c, v;
        if (b.dataset.f) { fac = +b.dataset.f; D.facade = String(fac); paint(); [].forEach.call(b.parentNode.children, function (x) { x.setAttribute('aria-pressed', x === b); }); return; }
        if (c === 'ex') { v = open = !open; spread(); } else if (c === 'lot') v = lot.visible = !lot.visible; else if (c === 'auto') v = auto = !auto; else if (c === 'wide') { v = wide = !wide; r = wide ? 780 : R0; } else return;
        b.setAttribute('aria-pressed', v);
      }
      o.root.addEventListener('click', act);
      var X = {
        active: function (v) { on = v; run(); }, tools: tools,
        destroy: function () {
          dead = true; run(); ro.disconnect(); io.disconnect(); clearTimeout(tipT); o.root.removeEventListener('click', rowTap); o.root.removeEventListener('keydown', rowKey); o.root.removeEventListener('click', act);
          sc.traverse(function (m) { if (m.geometry) m.geometry.dispose(); [].concat(m.material || []).forEach(function (x) { x.dispose(); }); }); Object.keys(TX).forEach(function (k) { TX[k].dispose(); }); ren.dispose(); ren.forceContextLoss(); ren.domElement.remove();
        }
      };
      if (tgt) {
        stand(null, [], false); o.set('bld', '건축물대장을 받는 중…'); o.say('');   /* 매스를 먼저 세우고, 대장이 오면 층을 갈아 끼운다 */
        register(p.pnu).then(function (R) {
          if (dead) return; if (!R.titles.length) throw new Error('empty');
          /* 동이 여럿이면 지금 세운 건물과 연면적·높이가 가장 가까운 표제부 */
          function gap(x) { return Math.abs((+x.totArea || 0) - (+tq.totalarea || 0)) + Math.abs((+x.heit || 0) - (+tq.height || 0)); }
          var t = R.titles.slice().sort(function (a, b) { return gap(a) - gap(b); })[0], own = R.rows.filter(function (x) { return String(x.mgmBldrgstPk) === String(t.mgmBldrgstPk); });
          stand(t, floorsOf(R.titles.length > 1 || own.length ? own : R.rows), false);
        }).catch(function () { if (!dead) stand(null, [], true); });
      } else {
        o.set('floors', ''); o.set('bld', fail ? '미확인' : '건물 자료 없음');
        o.say(fail ? '건물 자료를 받지 못했습니다 — 잠시 뒤 다시' : tiny ? '이 필지를 대표할 건물 자료가 없습니다 (임야·나대지) — 작은 건물은 주변 건물로 표시' : '이 필지에는 건물 자료가 없습니다 (임야·나대지)', ['terrain'], true);
      }
      run(); o.ready(X);
    }
  };
})(window);
