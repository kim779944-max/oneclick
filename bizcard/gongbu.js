/* ==========================================================================
   4대 공부 자동 첨부 (브이월드 + 건축HUB)
   · 주소 → 좌표 → 필지(PNU) → 토지대장·토지특성·공시지가·이용계획·건축물대장
   · 사진이 없을 때 쓰는 지적항공도(항공사진 + 지적) 정지영상 주소도 여기서 만든다.
   · 서버 없이 브라우저에서 직접 호출한다. (브이월드는 JSONP, 건축HUB는 CORS 허용)
   ========================================================================== */
(function (g) {
  'use strict';

  var VW = 'https://api.vworld.kr', DATA = VW + '/req/data', NED = VW + '/ned/data',
    API = VW + '/req/address', IMG = VW + '/req/image',
    DG = 'https://apis.data.go.kr/1613000/BldRgstHubService';

  var VW_DEF = ((window.KTS_GOV||{}).vwKey||'');                       /* 대표님 발급 키(autooneclick.com) */
  var DG_DEF = ((window.KTS_GOV||{}).dgKey||''); /* 건축HUB 일반 인증키 */
  var DOMAIN = 'autooneclick.com';

  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v } catch (e) { return d } },
    set: function (k, v) { try { localStorage.setItem(k, v) } catch (e) { } }
  };
  function key() { var v = LS.get('kts_bc_vk', null); return (v == null || v === '') ? VW_DEF : v }
  function dgk() { var v = LS.get('kts_bc_dg', null); return (v == null || v === '') ? DG_DEF : v }

  function arr(x) { return Array.isArray(x) ? x : (x && typeof x === 'object' ? [x] : []) }

  /* 브이월드는 CORS 헤더를 주지 않는다 → JSONP. 다만 같은 키로 동시에 여러 건을 보내면
     응답이 밀린다(실측: 3건 동시요청 중 2건 타임아웃) → 한 번에 한 건씩 줄을 세운다. */
  var Q = [], BUSY = false;
  function enqueue(fn) {
    return new Promise(function (res, rej) {
      Q.push({ fn: fn, res: res, rej: rej }); drain();
    });
  }
  function drain() {
    if (BUSY || !Q.length) return;
    BUSY = true;
    var job = Q.shift();
    Promise.resolve().then(job.fn).then(function (v) { BUSY = false; job.res(v); drain(); },
      function (e) { BUSY = false; job.rej(e); drain(); });
  }

  function jsonp(url, ms) {
    if (/[?&]key=(&|$)/.test(url)) return Promise.resolve({ __err: 'nokey' });   /* 044 — 키가 없으면 빈 키로 부르지 않는다 */
    return new Promise(function (res) {
      var cb = '__ktsbc' + Math.floor(Math.random() * 1e7),
        s = document.createElement('script'), done = false;
      function fin(v) {
        if (done) return; done = true;
        try { delete window[cb] } catch (e) { window[cb] = null }
        if (s.parentNode) s.parentNode.removeChild(s);
        res(v);
      }
      var tm = setTimeout(function () { fin({ __err: 'timeout' }) }, ms || 12000);
      window[cb] = function (d) { clearTimeout(tm); fin(d) };
      s.onerror = function () { clearTimeout(tm); fin({ __err: 'network' }) };
      var u = url + (url.indexOf('?') < 0 ? '?' : '&') + 'callback=' + cb;
      s.src = (g.KTS_GOV && KTS_GOV.vw) ? KTS_GOV.vw(u) : u;   /* 044 — 서버 통로가 열려 있으면 그리로 */
      document.head.appendChild(s);
    });
  }

  /* 한 건씩 — 타임아웃이면 한 번 다시 */
  function http(url, ms, tries) {
    tries = (tries == null) ? 2 : tries;
    return enqueue(function () { return jsonp(url, ms) }).then(function (r) {
      if (r && r.__err && r.__err !== 'nokey' && tries > 1) return http(url, ms, tries - 1);
      return r;
    });
  }

  /* ---------- 1) 주소 → 좌표 ---------- */
  function geocodeOne(q, type) {
    var url = API + '?service=address&request=getcoord&version=2.0&crs=EPSG:4326&format=json&type=' + type
      + '&key=' + encodeURIComponent(key()) + '&domain=' + DOMAIN + '&address=' + encodeURIComponent(q);
    return http(url, 9000).then(function (r) {
      if (r && r.response && r.response.status === 'OK' && r.response.result && r.response.result.point) {
        var p = r.response.result.point;
        return {
          lat: +p.y, lon: +p.x,
          text: (r.response.result.refined && r.response.result.refined.text) || q
        };
      }
      return null;
    }).catch(function () { return null });
  }

  function geocode(addr) {
    var q = String(addr || '').trim();
    if (!q) return Promise.resolve(null);
    var bare = q.replace(/\s*\d{1,5}(-\d{1,5})?\s*$/, '').trim();
    var variants = [q];
    if (bare && bare !== q) variants.push(bare);
    var i = 0;
    function step() {
      if (i >= variants.length) return Promise.resolve(null);
      var v = variants[i++];
      return geocodeOne(v, 'parcel').then(function (r) { return r || geocodeOne(v, 'road') }).then(function (r) {
        return r || step();
      });
    }
    return step();
  }

  /* ---------- 2) 좌표 → 필지 ---------- */
  function parcelAt(lat, lon) {
    var url = DATA + '?service=data&request=GetFeature&version=2.0&data=LP_PA_CBND_BUBUN'
      + '&key=' + encodeURIComponent(key()) + '&domain=' + DOMAIN
      + '&format=json&size=1&page=1&geometry=true&attribute=true&crs=EPSG:4326'
      + '&geomFilter=' + encodeURIComponent('POINT(' + lon.toFixed(7) + ' ' + lat.toFixed(7) + ')');
    return http(url, 12000).then(function (r) {
      if (!r || r.__err || !r.response || r.response.status !== 'OK') return null;
      var fc = r.response.result && r.response.result.featureCollection;
      var ft = fc && fc.features && fc.features[0];
      if (!ft) return null;
      var pr = ft.properties || {};
      return { pnu: pr.pnu || '', jibun: pr.jibun || '', addr: pr.addr || '', jiga: pr.jiga ? +pr.jiga : null };
    }).catch(function () { return null });
  }

  /* ---------- 3) 토지대장 · 토지특성 · 공시지가 · 이용계획 ---------- */
  function nedToji(pnu) {
    return http(NED + '/ladfrlList?key=' + encodeURIComponent(key()) + '&domain=' + DOMAIN
      + '&format=json&pnu=' + pnu + '&numOfRows=3&pageNo=1')
      .then(function (r) {
        if (!r || r.__err || !r.ladfrlVOList) return null;
        return arr(r.ladfrlVOList.ladfrlVOList)[0] || null;
      }).catch(function () { return null });
  }

  function nedChar(pnu) {
    var y = new Date().getFullYear(), i = 0;
    function step() {
      if (i > 2) return Promise.resolve(null);
      var yr = y - i; i++;
      return http(NED + '/getLandCharacteristics?key=' + encodeURIComponent(key()) + '&domain=' + DOMAIN
        + '&format=json&pnu=' + pnu + '&numOfRows=30&pageNo=1&stdrYear=' + yr)
        .then(function (r) {
          var f = arr(r && r.landCharacteristicss && r.landCharacteristicss.field);
          if (!f.length) return step();
          f.sort(function (a, b) { return String(b.lastUpdtDt || '').localeCompare(String(a.lastUpdtDt || '')) });
          return f[0];
        }).catch(function () { return step() });
    }
    return step();
  }

  function nedPrice(pnu) {
    /* 704 — 최신 연도(2026)부터 stdrYear로 조회해 전 화면 공시지가 연도 통일. 그 해 자료 없을 때만 직전 연도 */
    var y = new Date().getFullYear(), i = 0;
    function step() {
      if (i > 3) return Promise.resolve(null);
      var yr = y - i; i++;
      return http(NED + '/getIndvdLandPriceAttr?key=' + encodeURIComponent(key()) + '&domain=' + DOMAIN
        + '&format=json&pnu=' + pnu + '&numOfRows=40&pageNo=1&stdrYear=' + yr)
        .then(function (r) {
          var f = arr(r && r.indvdLandPrices && r.indvdLandPrices.field).filter(function (x) { return +x.pblntfPclnd > 0; });
          if (!f.length) return step();
          f.sort(function (a, b) { return String(b.pblntfDe || '').localeCompare(String(a.pblntfDe || '')); });
          return f[0];
        }).catch(function () { return step() });
    }
    return step();
  }

  function nedUse(pnu) {
    return http(NED + '/getLandUseAttr?key=' + encodeURIComponent(key()) + '&domain=' + DOMAIN
      + '&format=json&pnu=' + pnu + '&numOfRows=200&pageNo=1')
      .then(function (r) {
        var f = arr(r && r.landUses && r.landUses.field);
        var seen = {}, out = [];
        f.forEach(function (x) {
          var k = (x.cnflcAtNm || '') + '|' + (x.prposAreaDstrcCodeNm || '') + '|' + (x.prposAreaDstrcCode || '');
          if (seen[k]) return;
          seen[k] = 1;
          out.push({ cnflc: x.cnflcAtNm || '', nm: x.prposAreaDstrcCodeNm || '', code: x.prposAreaDstrcCode || '' });
        });
        return out;
      }).catch(function () { return [] });
  }

  /* ---------- 4) 건축물대장 ---------- */
  function bld(pnu) {
    if (!pnu) return Promise.resolve({ st: 'NOPNU' });
    var k = dgk();
    if (!k) return Promise.resolve({ st: 'NOKEY' });
    var sg = pnu.slice(0, 5), bd = pnu.slice(5, 10), pg = (pnu.charAt(10) === '2' ? '1' : '0'),
      bun = pnu.slice(11, 15), ji = pnu.slice(15, 19);
    var q = '?serviceKey=' + ((k.indexOf('%') >= 0) ? k : encodeURIComponent(k))
      + '&sigunguCd=' + sg + '&bjdongCd=' + bd + '&platGbCd=' + pg + '&bun=' + bun + '&ji=' + ji;
    var url = DG + '/getBrTitleInfo' + q + '&_type=json&numOfRows=10&pageNo=1';
    return fetch((window.KTS_GOV?KTS_GOV.dg(url):url), { headers: { Accept: 'application/json' } }).then(function (r) { return r.text() }).then(function (t) {
      var j = null; try { j = JSON.parse(t) } catch (e) { }
      if (!j) return { st: 'BADJSON' };
      if (j.OpenAPI_ServiceResponse) {
        var m = (j.OpenAPI_ServiceResponse.cmmMsgHeader || {}) || {};
        return { st: 'KEYERR', msg: m.returnAuthMsg || m.errMsg || 'API 오류' };
      }
      var code = ((j.response && j.response.header) || {}).resultCode;
      if (code && code !== '00' && code !== '0') return { st: 'ERR', msg: (j.response.header || {}).resultMsg || '' };
      var body = (j.response && j.response.body) || {};
      var it = (body.items && body.items.item) || [];
      if (!Array.isArray(it)) it = it ? [it] : [];
      return { st: it.length ? 'OK' : 'EMPTY', items: it };
    }).catch(function (e) { return { st: 'NET', msg: String(e && e.message || e).slice(0, 80) } });
  }

  /* ---------- 4-2) 집합건물 전유부 — 호실별 전유면적 (347번) ----------
     건축HUB getBrExposPubuseAreaInfo 는 한 번에 100건까지만 준다(실측 1,147건 건물은 12번 나눠 받는다).
     · 호실별로 「전유」와 「공용」을 나눠 더한다(전유=실사용 면적, 공용=분양에 얹히는 면적)
     · addr 에 「309호」처럼 호가 있으면 그 호실만 골라 합계를 낸다 */
  function hoKeys(text) {
    var out = [], seen = {};
    var re = /(\d{1,4})\s*호/g, m;
    while ((m = re.exec(String(text || '')))) {
      var h = m[1] + '호';
      if (!seen[h]) { seen[h] = 1; out.push(h) }
    }
    return out;
  }
  function expos(pnu, hosil, ms) {
    if (!pnu) return Promise.resolve({ st: 'NOPNU' });
    var k = dgk();
    if (!k) return Promise.resolve({ st: 'NOKEY' });
    var sg = pnu.slice(0, 5), bd = pnu.slice(5, 10), pg = (pnu.charAt(10) === '2' ? '1' : '0'),
      bun = pnu.slice(11, 15), ji = pnu.slice(15, 19);
    var base = '?serviceKey=' + ((k.indexOf('%') >= 0) ? k : encodeURIComponent(k))
      + '&sigunguCd=' + sg + '&bjdongCd=' + bd + '&platGbCd=' + pg + '&bun=' + bun + '&ji=' + ji
      + '&_type=json&numOfRows=100';
    var rows = [], page = 1, total = 1, guard = 0;
    /* 건물 하나가 아주 커도 40페이지(4,000칸)에서 멈춘다 */
    function step() {
      if (page > total || guard++ > 40) return Promise.resolve();
      return fetch((window.KTS_GOV?KTS_GOV.dg(DG + '/getBrExposPubuseAreaInfo' + base + '&pageNo=' + page):DG + '/getBrExposPubuseAreaInfo' + base + '&pageNo=' + page), { headers: { Accept: 'application/json' } })
        .then(function (r) { return r.text() }).then(function (t) {
          var j = null; try { j = JSON.parse(t) } catch (e) { }
          if (!j || j.OpenAPI_ServiceResponse) return;
          var body = (j.response && j.response.body) || {};
          total = Math.max(1, Math.ceil((+body.totalCount || 0) / 100));
          var it = (body.items && body.items.item) || [];
          if (!Array.isArray(it)) it = it ? [it] : [];
          it.forEach(function (x) {
            rows.push({
              dong: String(x.dongNm || '').trim(), ho: String(x.hoNm || '').trim(),
              flr: x.flrNoNm || (x.flrNo != null ? String(x.flrNo) : ''),
              gb: x.exposPubuseGbCdNm || '', area: +x.area || 0,
              purps: x.mainPurpsCdNm || ''
            });
          });
          page++;
          return step();
        }).catch(function () { });
    }
    return step().then(function () {
      if (!rows.length) return { st: 'EMPTY' };
      var byHo = {}, order = [], tot = { juneon: 0, gongyong: 0 };
      rows.forEach(function (r) {
        var isJ = /전유/.test(r.gb);
        var key = r.ho || '공용';
        if (!byHo[key]) { byHo[key] = { ho: key, juneon: 0, gongyong: 0, purps: '' }; order.push(key) }
        if (isJ) byHo[key].juneon += r.area; else byHo[key].gongyong += r.area;
        if (isJ && !byHo[key].purps) byHo[key].purps = r.purps;
        if (isJ) tot.juneon += r.area; else tot.gongyong += r.area;
      });
      var want = (hosil && hosil.length) ? hosil : hoKeys('');
      var pick = [], seen = {};
      want.forEach(function (h) {
        var v = byHo[h];
        if (v && !seen[h]) { seen[h] = 1; pick.push({ ho: h, juneon: Math.round(v.juneon * 100) / 100, gongyong: Math.round(v.gongyong * 100) / 100, purps: v.purps }) }
      });
      var res = { st: 'OK', rows: rows.length, byHo: byHo, order: order, total: { juneon: Math.round(tot.juneon * 100) / 100, gongyong: Math.round(tot.gongyong * 100) / 100 }, ms: ms };
      if (pick.length) {
        var jj = 0, gg = 0;
        pick.forEach(function (p) { jj += p.juneon; gg += p.gongyong });
        res.pick = pick;
        res.juneon = Math.round(jj * 100) / 100;
        res.gongyong = Math.round(gg * 100) / 100;
      }
      return res;
    }).catch(function () { return { st: 'ERR' } });
  }

  /* ---------- 5) 좌표만 빠르게 (목록 썸네일용) ---------- */
  function geo(addr) {
    var t0 = Date.now();
    return geocode(addr).then(function (pt) {
      if (!pt) return { st: 'NOT_FOUND', ms: Date.now() - t0 };
      return parcelAt(pt.lat, pt.lon).then(function (pc) {
        return {
          st: 'OK', ms: Date.now() - t0, lat: pt.lat, lon: pt.lon,
          addr: (pc && pc.addr) || pt.text, pnu: (pc && pc.pnu) || '',
          jibun: (pc && pc.jibun) || '', jiga: (pc && pc.jiga) || null,
          map: mapUrl(pt.lat, pt.lon)
        };
      });
    }).catch(function (e) { return { st: 'ERR', msg: String(e && e.message || e).slice(0, 80) } });
  }

  /* ---------- 6) 지적항공도(사진 없을 때 대표사진) ---------- */
  function mapUrl(lat, lon, w, h, zoom, base) {
    if (!isFinite(lat) || !isFinite(lon)) return '';
    return IMG + '?service=image&request=getmap&key=' + encodeURIComponent(key())
      + '&domain=' + DOMAIN + '&format=png&basemap=' + (base || 'PHOTO_HYBRID')
      + '&center=' + (+lon).toFixed(6) + ',' + (+lat).toFixed(6)
      + '&zoom=' + (zoom || 16) + '&size=' + (w || 800) + ',' + (h || 520) + '&crs=EPSG:4326';
  }
  /* 302수리C — 지적도: 브이월드 이미지 API 에 연속지적도 레이어를 얹어 받는다(위성과 다른 그림) */
  function cadUrl(lat, lon, w, h, zoom) {
    if (!isFinite(lat) || !isFinite(lon)) return '';
    return IMG + '?service=image&request=getmap&key=' + encodeURIComponent(key())
      + '&domain=' + DOMAIN + '&format=png&basemap=GRAPHIC_WHITE&layers=lp_pa_cbnd_bonbun,lp_pa_cbnd_bubun'
      + '&center=' + (+lon).toFixed(6) + ',' + (+lat).toFixed(6)
      + '&zoom=' + (zoom || 17) + '&size=' + (w || 900) + ',' + (h || 560) + '&crs=EPSG:4326';
  }

  /* 사진이 없을 때 쓰는 **지적항공도** — 항공사진 위에 지적선을 겹친 한 장 (349번)
     · 저장(캔버스)에는 브이월드 그림이 CORS로 들어가지 않아 지적선 그림으로 대신 그린다 */
  function jijukAirUrl(lat, lon, w, h, zoom) {
    if (!isFinite(lat) || !isFinite(lon)) return '';
    return IMG + '?service=image&request=getmap&key=' + encodeURIComponent(key())
      + '&domain=' + DOMAIN + '&format=png&basemap=PHOTO_HYBRID&layers=lp_pa_cbnd_bonbun,lp_pa_cbnd_bubun'
      + '&center=' + (+lon).toFixed(6) + ',' + (+lat).toFixed(6)
      + '&zoom=' + (zoom || 17) + '&size=' + Math.min(1024, w || 900) + ',' + Math.min(1024, h || 600) + '&crs=EPSG:4326';
  }

  /* ---------- 전체 묶음 ---------- */
  function lookup(addr, cached, opts) {
    opts = opts || {};
    var t0 = Date.now();
    var first = (cached && cached.lat && cached.lon) ? Promise.resolve(cached) : geocode(addr);
    return first.then(function (pt) {
      if (!pt) return { st: 'NOT_FOUND', ms: Date.now() - t0 };
      return parcelAt(pt.lat, pt.lon).then(function (pc) {
        var pnu = pc && pc.pnu || '';
        var base = {
          st: 'OK', ms: Date.now() - t0, lat: pt.lat, lon: pt.lon,
          addr: (pc && pc.addr) || pt.text, pnu: pnu, jibun: pc && pc.jibun || '',
          jiga: pc && pc.jiga || null,
          map: mapUrl(pt.lat, pt.lon)
        };
        if (!pnu) return base;
        base.jijukAir = jijukAirUrl(pt.lat, pt.lon, 1400, 940, 17);
        var hosil = opts.hosil || hoKeys(addr);
        return Promise.all([nedChar(pnu), nedPrice(pnu), nedUse(pnu), nedToji(pnu), bld(pnu)]).then(function (r) {
          base.char = r[0]; base.price = r[1]; base.use = r[2]; base.toji = r[3]; base.bld = r[4];
          /* 전유부는 다른 조회가 끝난 뒤 따로 — 건축HUB에 동시에 6건을 보내면 503으로 밀린다(실측) */
          function exTry(n) {
            return expos(pnu, hosil).then(function (ex) {
              if (n < 2 && (!ex || ex.st === 'EMPTY' || ex.st === 'ERR')) {
                return new Promise(function (res) { setTimeout(res, 500) }).then(function () { return exTry(n + 1) });
              }
              return ex;
            }).catch(function () { return { st: 'ERR' } });
          }
          return exTry(0).then(function (ex) {
            base.expos = ex;
            if (ex && ex.st === 'OK') {
              base.hosil = hosil;
              if (ex.pick) { base.exposM2 = ex.juneon; base.gongyuM2 = ex.gongyong }
            }
            base.ms = Date.now() - t0;
            return base;
          });
        });
      });
    }).catch(function (e) {
      return { st: 'ERR', msg: String(e && e.message || e).slice(0, 80), ms: Date.now() - t0 };
    });
  }

  g.KTS_GB = { lookup: lookup, geo: geo, mapUrl: mapUrl, cadUrl: cadUrl, jijukAirUrl: jijukAirUrl,
    geocode: geocode, bld: bld, char: nedChar, use: nedUse, expos: expos, hoKeys: hoKeys };
})(window);
