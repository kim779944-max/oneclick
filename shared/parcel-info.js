/* ==========================================================================
   4대 공부 공통 연결 (2026-12-02)
   --------------------------------------------------------------------------
   · 엔진은 bizcard/gongbu.js 하나(window.KTS_GB) — 새 API·새 키를 만들지 않는다.
   · 이 파일은 **캐시·상태값·한 번만 조회**를 맡는다.
     등록(문자 붙여넣기) · 매물장 · 명함에서 여는 물건표 · 물건 상세가 모두 여기를 부른다.
   · 실패·미조회는 빈칸이 아니라 상태값으로 남긴다.
     gbSt: 'ok' | 'loading' | 'noaddr' | 'notfound' | 'err' | 'engine'
   · 같은 필지(PNU)는 다시 조회하지 않는다 — 이 기기 저장소에 30일 캐시.
   ========================================================================== */
(function (g) {
  'use strict';

  var CK = 'kts_parcel_cache_v1', MAX = 160, TTL = 1000 * 60 * 60 * 24 * 30;
  var asking = {};

  function readCache() {
    try { var o = JSON.parse(localStorage.getItem(CK) || '{}'); return (o && typeof o === 'object') ? o : {}; }
    catch (e) { return {}; }
  }
  function writeCache(o) {
    try { localStorage.setItem(CK, JSON.stringify(o)); }
    catch (e) {
      /* 저장소가 찼으면 오래된 것부터 절반 버리고 한 번 더 */
      try {
        var ks = Object.keys(o).sort(function (a, b) { return (o[a].t || 0) - (o[b].t || 0); });
        ks.slice(0, Math.ceil(ks.length / 2)).forEach(function (k) { delete o[k]; });
        localStorage.setItem(CK, JSON.stringify(o));
      } catch (e2) { }
    }
  }

  var PREFIX = /^(서울특별시|서울시|서울|부산광역시|부산시|부산|대구광역시|대구|인천광역시|인천|광주광역시|광주|대전광역시|대전|울산광역시|울산|세종특별자치시|세종시|세종|경기도|경기|강원특별자치도|강원도|강원|충청북도|충북|충청남도|충남|전북특별자치도|전라북도|전북|전라남도|전남|경상북도|경북|경상남도|경남|제주특별자치도|제주도|제주)/;
  function norm(addr) {
    return String(addr == null ? '' : addr).replace(/\s+/g, ' ').trim();
  }
  /* 같은 지번을 다르게 적어도 한 칸으로 — 시·도 이름과 띄어쓰기를 지운다 */
  function normKey(addr) {
    var s = norm(addr).replace(/\s+/g, '');
    s = s.replace(PREFIX, '');
    return s;
  }
  function keyOf(it) {
    if (!it) return '';
    if (it.pnu) return 'p:' + it.pnu;
    var k = normKey(it.addr);
    return k ? 'a:' + k : '';
  }

  /* 저장할 때는 물건표가 실제로 읽는 것만 — 전유부 전체 표(수천 줄)는 버린다 */
  function slim(gb) {
    if (!gb || typeof gb !== 'object') return gb;
    var o = {};
    for (var k in gb) if (k !== 'expos') o[k] = gb[k];
    if (gb.expos && gb.expos.st === 'OK') {
      o.expos = { st: 'OK', rows: gb.expos.rows, total: gb.expos.total, pick: gb.expos.pick || null };
    } else o.expos = gb.expos;
    if (o.bld && o.bld.items && o.bld.items.length > 3) o.bld = { st: o.bld.st, items: o.bld.items.slice(0, 3) };
    return o;
  }

  function apply(it, gb) {
    if (!it || !gb) return it;
    it.gb = gb;
    if (gb.st === 'OK') {
      it.gbSt = 'ok';
      if (gb.lat) { it.lat = gb.lat; it.lon = gb.lon; }
      if (gb.pnu) it.pnu = gb.pnu;
      if (gb.jibun && !it.jibun) it.jibun = String(gb.jibun).replace(/[^0-9-]/g, '');
      if (!it.areaM2) {
        var a = +(gb.char && gb.char.lndpclAr || gb.toji && gb.toji.lndpclAr || 0);
        if (a > 0) { it.areaM2 = a; it.areaP = Math.round(a / 3.305785); }
      }
      if (gb.exposM2) {
        it.exposM2 = gb.exposM2; it.gongyuM2 = gb.gongyuM2;
        if (gb.hosil) it.hosil = gb.hosil;
      }
      if (gb.map) it.map = gb.map;
      if (gb.jijukAir) it.jijukAir = gb.jijukAir;
    } else {
      it.gbSt = (gb.st === 'NOT_FOUND') ? 'notfound' : (gb.st === 'NOADDR' ? 'noaddr' : 'err');
    }
    return it;
  }

  /* 한 건 조회 — 같은 지번이 이미 줄 서 있으면 그 약속을 같이 쓴다 */
  function ensure(it, opt) {
    opt = opt || {};
    if (!it) return Promise.resolve({ st: 'NOADDR' });
    var addr = norm(it.addr);
    if (!addr) {
      it.gb = null; it.gbSt = 'noaddr';
      if (opt.onUpdate) { try { opt.onUpdate(it.gbSt) } catch (e) { } }
      return Promise.resolve({ st: 'NOADDR' });
    }
    if (it.gb && it.gb.st === 'OK') { it.gbSt = 'ok'; return Promise.resolve(it.gb); }
    if (!g.KTS_GB) {
      it.gbSt = 'engine';
      if (opt.onUpdate) { try { opt.onUpdate(it.gbSt) } catch (e) { } }
      return Promise.resolve({ st: 'ENGINE' });
    }
    var k = keyOf(it) || ('a:' + normKey(addr));
    /* 같은 지번이 이미 줄 서 있으면 그 약속에 내 매물도 얹는다(결과는 모두에게 적용) */
    if (asking[k]) { asking[k].its.push({ it: it, cb: opt.onUpdate }); return asking[k].p; }

    var c = readCache()[k];
    if (c && c.gb && c.gb.st === 'OK' && (Date.now() - (+c.t || 0) < TTL)) {
      apply(it, c.gb);
      if (opt.onUpdate) { try { opt.onUpdate(it.gbSt) } catch (e) { } }
      return Promise.resolve(it.gb);
    }

    it.gbSt = 'loading';
    if (opt.onUpdate) { try { opt.onUpdate(it.gbSt) } catch (e) { } }
    var prev = (it.lat && it.lon) ? { lat: it.lat, lon: it.lon } : null;
    var rec = { its: [{ it: it, cb: opt.onUpdate }] };
    function each(fn) { rec.its.forEach(function (x) { try { fn(x) } catch (e) { } }); }

    rec.p = g.KTS_GB.lookup(addr, prev, { hosil: it.hosil }).then(function (r) {
      r = r || { st: 'ERR' };
      delete asking[k];
      if (r.st === 'OK') {
        var sg = slim(r);
        each(function (x) { apply(x.it, sg); });
        var o = readCache();
        o['p:' + (sg.pnu || '')] = { t: Date.now(), gb: sg };
        o['a:' + normKey(addr)] = { t: Date.now(), gb: sg };
        var ks = Object.keys(o);
        if (ks.length > MAX) {
          ks.sort(function (a, b) { return (o[a].t || 0) - (o[b].t || 0); });
          for (var i = 0; i < ks.length - MAX; i++) delete o[ks[i]];
        }
        writeCache(o);
      } else {
        each(function (x) { apply(x.it, r); });
      }
      each(function (x) { if (x.cb) x.cb(x.it.gbSt); });
      return r;
    }).catch(function () {
      delete asking[k];
      each(function (x) { x.it.gbSt = 'err'; });
      each(function (x) { if (x.cb) x.cb(x.it.gbSt); });
      return { st: 'ERR' };
    });
    asking[k] = rec;
    return rec.p;
  }

  /* 이 기기 매물장(kts_bc_items)에 조회 결과를 되담는다 — 명함·물건표가 바로 쓴다 */
  function putItem(it) {
    if (!it || !it.id) return false;
    try {
      var list = JSON.parse(localStorage.getItem('kts_bc_items') || '[]') || [];
      for (var i = 0; i < list.length; i++) {
        if (list[i].id !== it.id) continue;
        list[i].gb = it.gb || null;
        list[i].gbSt = it.gbSt || 'none';
        ['lat', 'lon', 'pnu', 'jibun', 'map', 'cad', 'jijukAir', 'areaM2', 'areaP',
          'exposM2', 'gongyuM2', 'hosil'].forEach(function (k) {
            if (it[k] != null && it[k] !== '') list[i][k] = it[k];
          });
        localStorage.setItem('kts_bc_items', JSON.stringify(list));
        return true;
      }
    } catch (e) { }
    return false;
  }

  /* 타일·한 줄에 넣는 짧은 상태 */
  function shortStatus(st) {
    if (st === 'loading') return '불러오는 중';
    if (st === 'noaddr') return '주소 필요';
    if (st === 'notfound') return '주소 확인 필요';
    if (st === 'err') return '조회 실패 · 재시도';
    if (st === 'engine') return '조회 모듈 없음';
    return '';
  }
  function statusText(st) {
    if (st === 'loading') return '4대 공부 불러오는 중…';
    if (st === 'noaddr') return '주소 필요 — 주소를 넣으면 4대 공부가 붙습니다';
    if (st === 'notfound') return '주소를 찾지 못했습니다 · 주소 확인 필요';
    if (st === 'err') return '조회 실패 · 다시 시도';
    if (st === 'engine') return '조회 모듈을 불러오지 못했습니다';
    return '';
  }
  /* 한 줄 요약 — 물건표·등록 화면이 같은 문구를 쓴다 */
  function summary(gb, it) {
    gb = gb || (it && it.gb) || {};
    var ch = gb.char || {}, toji = gb.toji || {}, b = gb.bld || {};
    var area = (it && it.areaM2) || (ch.lndpclAr ? +ch.lndpclAr : null) || (toji.lndpclAr ? +toji.lndpclAr : null);
    var jimok = ch.lndcgrCodeNm || toji.lndcgrCodeNm || '';
    var zone = '';
    var uses = (gb.use || []).map(function (u) { return u.nm }).filter(Boolean);
    for (var i = 0; i < uses.length; i++) if (/지역$/.test(uses[i])) { zone = uses[i]; break; }
    if (!zone) zone = ch.prposArea1Nm || '';
    var jiga = (gb.price && +gb.price.pblntfPclnd) || (ch.pblntfPclnd ? +ch.pblntfPclnd : 0) || (gb.jiga ? +gb.jiga : 0) || 0;
    var bOK = b.st === 'OK' && b.items && b.items[0];
    return {
      jimok: jimok, area: area || null, zone: zone, jiga: jiga || null,
      bld: bOK ? (b.items[0].mainPurpsCdNm || '건축물 있음') : (b.st === 'EMPTY' ? '' : ''),
      bldArea: bOK && b.items[0].totArea ? +b.items[0].totArea : null,
      bldSt: b.st || ''
    };
  }

  g.KTS_PARCEL = {
    ensure: ensure, putItem: putItem, statusText: statusText, shortStatus: shortStatus, summary: summary,
    apply: apply, keyOf: keyOf, normKey: normKey, cache: readCache
  };
})(window);
