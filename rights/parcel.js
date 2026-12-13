/* ==========================================================================
   필지 조회 한 벌 — /rights/(권리분석)와 /suji/(수지분석)가 함께 쓴다 (020 · 2026-12-13)
   · 주소 찾기·토지특성·이용계획·건축물대장 엔진은 bizcard/gongbu.js(window.KTS_GB)를 그대로 부른다.
   · 여기서 하는 일: 입력 지번과 찾은 필지가 같은지 대조 · 필지 경계(링) · 토지대장 · 공시지가 · 접한 도로 필지
   · 경사는 rights/terrain.js (경사도 화면과 같은 계산)
   쓰는 법: KTS_RP.find('포천시 소흘읍 이동교리 산99', {on:function(단계,P){…}}).then(P)
   P.st: 'OK' | 'NOADDR' | 'NOJIBUN' | 'NOT_FOUND' | 'ERR'
   ========================================================================== */
(function (g) {
  'use strict';
  var DOMAIN = 'autooneclick.com', VW = 'https://api.vworld.kr';
  function key() { try { return new URL(g.KTS_GB.mapUrl(37, 127)).searchParams.get('key') || '' } catch (e) { return '' } }
  function arr(x) { return Array.isArray(x) ? x : (x && typeof x === 'object' ? [x] : []) }
  function jsonp1(url, ms) {
    return new Promise(function (res) {
      var cb = '__ktsrp' + Math.floor(Math.random() * 1e9), s = document.createElement('script'), done = false;
      function fin(v) { if (done) return; done = true; clearTimeout(tm); g[cb] = function () { }; setTimeout(function () { try { delete g[cb] } catch (e) { } }, 20000); if (s.parentNode) s.parentNode.removeChild(s); res(v) }
      var tm = setTimeout(function () { fin({ __err: 'timeout' }) }, ms || 9000);
      g[cb] = fin; s.onerror = function () { fin({ __err: 'network' }) };
      s.src = url + '&callback=' + cb; document.head.appendChild(s);
    });
  }
  function jsonp(url, ms) { return jsonp1(url, ms).then(function (r) { return r && r.__err ? jsonp1(url, ms) : r }) }
  function q(o) { return Object.keys(o).map(function (k) { return k + '=' + encodeURIComponent(o[k]) }).join('&') }
  function cbnd(filter, geom, size) {
    return jsonp(VW + '/req/data?' + q({ service: 'data', request: 'GetFeature', version: '2.0', data: 'LP_PA_CBND_BUBUN', key: key(), domain: DOMAIN,
      format: 'json', size: size || 1, page: 1, geometry: !!geom, attribute: true, crs: 'EPSG:4326', geomFilter: filter }), 12000)
      .then(function (r) {
        if (!r || r.__err || !r.response) return null;
        if (r.response.status === 'NOT_FOUND') return [];
        if (r.response.status !== 'OK') return null;
        var fc = r.response.result && r.response.result.featureCollection; return (fc && fc.features) || [];
      });
  }
  function ned(path, list, item, o) {
    return jsonp(VW + '/ned/data/' + path + '?' + q(Object.assign({ key: key(), domain: DOMAIN, format: 'json', numOfRows: 40, pageNo: 1 }, o)))
      .then(function (r) { return r && !r.__err && r[list] ? arr(r[list][item]) : null });
  }
  function ringsOf(gm) {
    if (!gm) return [];
    if (gm.type === 'Polygon') return gm.coordinates.slice();
    var o = []; if (gm.type === 'MultiPolygon') gm.coordinates.forEach(function (p) { p.forEach(function (r) { o.push(r) }) });
    return o.filter(function (r) { return r && r.length > 2 });
  }
  function areaOf(rings, lat) {
    var ky = 111132, kx = 111320 * Math.cos(lat * Math.PI / 180), s = 0;
    rings.forEach(function (r) { for (var i = 0; i < r.length; i++) { var a = r[i], b = r[(i + 1) % r.length]; s += a[0] * kx * b[1] * ky - b[0] * kx * a[1] * ky } });
    return Math.abs(s / 2);
  }

  /* 입력에서 번지를 읽는다 — 지번이면 {san,bun,ji}, 도로명이면 {road,no}, 번지가 없으면 null */
  function readNo(s) {
    s = String(s || '').replace(/\*/g, '').replace(/\s+/g, ' ').trim();
    var m = s.match(/(?:로|길)\s*(\d+(?:-\d+)?)\s*(?:번지)?\s*(?:\(.*)?$/);
    if (m && !/(동|리|가)\s*\d/.test(s)) return { road: true, no: m[1] };
    m = s.match(/(산)?\s*(\d{1,4})(?:\s*-\s*(\d{1,4}))?\s*(?:번지)?\s*(?:[임전답대도]|잡)?\s*$/);
    if (!m) return null;
    return { san: !!m[1], bun: +m[2], ji: +(m[3] || 0) };
  }
  function pnuNo(p) { return { san: p.charAt(10) === '2', bun: +p.slice(11, 15), ji: +p.slice(15, 19) } }
  function clean(s) {
    return String(s || '').replace(/\*/g, '').replace(/([가-힣])산\s*(\d)/, '$1 산$2').replace(/(동|리|가)(\d)/, '$1 $2').replace(/산\s+(\d)/, '산$1').replace(/번지\s*$/, '').replace(/\s+/g, ' ').trim();
  }

  function find(input, opt) {
    opt = opt || {}; var on = opt.on || function () { }, t0 = Date.now(), txt = clean(input), no = readNo(txt);
    var P = { st: 'ERR', q: txt, at: new Date().toISOString() };
    if (!txt) { P.st = 'NOADDR'; return Promise.resolve(P) }
    if (!no) { P.st = 'NOJIBUN'; return Promise.resolve(P) }
    if (!g.KTS_GB) return Promise.resolve(P);
    return g.KTS_GB.geocode(txt).then(function (pt) {
      if (!pt) { P.st = 'NOT_FOUND'; return P }
      /* 엔진은 번지가 없으면 동네 한가운데를 돌려준다 → 도로명은 번호, 지번은 필지번호로 대조한다 */
      if (no.road && String(pt.text).replace(/\s/g, '').indexOf(no.no) < 0) { P.st = 'NOT_FOUND'; return P }
      P.lat = pt.lat; P.lon = pt.lon;
      return cbnd('POINT(' + pt.lon.toFixed(7) + ' ' + pt.lat.toFixed(7) + ')', true).then(function (fs) {
        if (fs === null) { P.st = 'ERR'; return P }
        var f = fs[0], pr = f && f.properties;
        if (!pr || !pr.pnu) { P.st = 'NOT_FOUND'; return P }
        if (!no.road) { var r = pnuNo(pr.pnu); if (r.san !== no.san || r.bun !== no.bun || r.ji !== no.ji) { P.st = 'NOT_FOUND'; return P } }
        P.st = 'OK'; P.pnu = pr.pnu; P.addr = pr.addr || pt.text; P.jibunRaw = pr.jibun || '';
        P.rings = ringsOf(f.geometry); P.areaMap = P.rings.length ? Math.round(areaOf(P.rings, pt.lat) * 10) / 10 : null;
        P.jimokMap = (String(P.jibunRaw).match(/[가-힣]+$/) || [''])[0];
        P.short = P.addr.replace(/^\S+(도|특별시|광역시|특별자치시|특별자치도)\s+/, '').replace(/산\s+(\d)/, '산$1');
        P.msFind = Date.now() - t0; on('parcel', P);
        return rest(P, on, t0);
      });
    }).catch(function () { P.st = P.pnu ? 'OK' : 'ERR'; return P });
  }

  function rest(P, on, t0) {
    var pnu = P.pnu;
    var slope = g.KTS_TERRAIN ? g.KTS_TERRAIN.parcel(P).then(function (s) { P.slope = s; on('slope', P) }, function () { P.slope = null; P.slopeErr = true; on('slope', P) }) : null;
    var bld = g.KTS_GB.bld(pnu).then(function (b) { P.bld = b; on('bld', P) }, function () { P.bld = { st: 'ERR' } });
    /* 브이월드는 동시에 보내면 밀린다 → 한 줄로 */
    var vw = g.KTS_GB.char(pnu).then(function (c) {
      P.char = c || null;
      if (c) {
        P.area = +c.lndpclAr || null; P.jimok = c.lndcgrCodeNm || ''; P.jiga = +c.pblntfPclnd || null; P.jigaYear = c.stdrYear || '';
        P.roadSide = c.roadSideCodeNm || ''; P.zoneMain = [c.prposArea1Nm, c.prposArea2Nm].filter(function (x) { return x && !/지정되지\s*않음/.test(x) }).join(' · ');
        P.use1 = c.ladUseSittnNm || '';
      }
      on('char', P); return g.KTS_GB.use(pnu);
    }).then(function (u) {
      P.zones = u && u.length ? u : null; on('use', P);
      return ned('ladfrlList', 'ladfrlVOList', 'ladfrlVOList', { pnu: pnu });
    }).then(function (t) {
      t = t && t[0];
      if (t) { P.toji = t; P.area = +t.lndpclAr || P.area; P.jimok = t.lndcgrCodeNm || P.jimok; P.owner = t.posesnSeCodeNm || ''; P.sharers = t.cnrsPsnCo }
      on('toji', P); return ned('getIndvdLandPriceAttr', 'indvdLandPrices', 'field', { pnu: pnu });
    }).then(function (f) {
      if (f && f.length) {
        f.sort(function (a, b) { return String(b.stdrYear || '').localeCompare(String(a.stdrYear || '')) || String(b.pblntfDe || '').localeCompare(String(a.pblntfDe || '')) });
        P.jiga = +f[0].pblntfPclnd || P.jiga; P.jigaYear = f[0].stdrYear || P.jigaYear; P.jigaDate = f[0].pblntfDe || '';
      }
      on('price', P); return roads(P);
    }).then(function () { on('road', P) });
    return Promise.all([slope, bld, vw]).then(function () { P.ms = Date.now() - t0; on('done', P); return P });
  }

  /* 이 필지와 맞닿은 「도로(지목 도)」 필지 — 지적도 경계가 만나는 것만 센다. 못 읽으면 null(0 아님) */
  function roads(P) {
    P.roadTouch = null;
    var r = (P.rings || [])[0]; if (!r) return Promise.resolve();
    var st = Math.max(1, Math.ceil(r.length / 90)), pts = r.filter(function (_, i) { return i % st === 0 });
    if (st > 1) { P.roadRough = true }
    var f = pts[0], l = pts[pts.length - 1]; if (f[0] !== l[0] || f[1] !== l[1]) pts.push(f);
    return cbnd('POLYGON((' + pts.map(function (p) { return p[0].toFixed(6) + ' ' + p[1].toFixed(6) }).join(',') + '))', false, 300).then(function (fs) {
      if (!fs) return;
      P.roadTouch = fs.map(function (x) { return x.properties || {} }).filter(function (x) { return x.pnu !== P.pnu && /도$/.test(x.jibun || '') }).map(function (x) { return x.jibun });
    });
  }

  g.KTS_RP = { find: find, readNo: readNo, clean: clean, areaOf: areaOf, pyeong: function (m2) { return m2 / 3.305785 } };
})(window);
