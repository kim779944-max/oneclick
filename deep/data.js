/* 심화편 매물장 — 자료 받기: 4대 공부(gb2) · 실거래(RTMS) · 등기부(deed-parse) · 임대표 사진 · AI 문장
   받은 값만 돌려준다. 못 받으면 이유를 돌려준다 — 빈 자리를 지어내지 않는다 (027 §6) */
(function (g) {
  'use strict';
  var BASE = 'https://apis.data.go.kr/1613000/', HOST = /pages\.dev$/.test(location.hostname) ? '' : 'https://oneclick-4ex.pages.dev';
  function n(v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) && x > 0 ? x : null; }
  function s(v) { return String(v == null ? '' : v).trim(); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function ls(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }

  /* ── 주소 → 4대 공부 ── */
  function gongbu(addr) {
    return g.KTS_GB2.lookup(addr).then(function (b) {
      if (!b || !b.pnu) return { ok: false, why: '주소를 찾지 못했습니다' };
      var ch = b.char || {}, list = ((b.bld && b.bld.items) || []).slice().sort(function (x, y) { return (n(y.totArea) || 0) - (n(x.totArea) || 0); }), t = list[0], o = { pnu: b.pnu, jibun: b.jibun || b.addr };
      var zs = (b.use || []).map(function (u) { return u && u.nm; }).concat(ch.prposArea1Nm).filter(function (z) { return /(주거|상업|공업|녹지|관리|농림|자연환경보전)지역$/.test(z || ''); });
      o.zone = zs.filter(function (z) { return !/^(도시|관리|주거|상업|공업|녹지)지역$/.test(z); })[0] || zs[0] || null;
      o.site = n(ch.lndpclAr) || (t ? n(t.platArea) : null);
      if (t) {
        o.title = s(t.bldNm) || null; o.road = s(t.newPlatPlc).replace(/^.*?(\S+[로길]\s*\d.*)$/, '$1').replace(/\s*\(.*$/, '') || null;
        o.built = s(t.useAprDay).slice(0, 4) || null; o.grossTotal = n(t.totArea); o.grossGround = n(t.vlRatEstmTotArea); o.far = n(t.vlRat); o.bcr = n(t.bcRat);
        o.floors = [n(t.ugrndFlrCnt) ? '지하 ' + n(t.ugrndFlrCnt) + '층' : '', n(t.grndFlrCnt) ? '지상 ' + n(t.grndFlrCnt) + '층' : ''].filter(Boolean).join(' · ') || null;
        o.lift = (n(t.rideUseElvtCnt) || 0) + (n(t.emgenUseElvtCnt) || 0); o.parking = ['indrMechUtcnt', 'oudrMechUtcnt', 'indrAutoUtcnt', 'oudrAutoUtcnt'].reduce(function (a, k) { return a + (n(t[k]) || 0); }, 0);
      }
      var miss = [o.zone ? '' : '용도지역', o.site ? '' : '대지면적', t ? '' : '건축물대장'].filter(Boolean);
      return { ok: true, v: o, addrFull: o.jibun || null, more: list.length > 1 ? list.length : 0, miss: miss };
    }).catch(function () { return { ok: false, why: '공부 서버가 응답하지 않습니다' }; });
  }

  /* ── 실거래 ── 열쇠: 심화편 → 기존 매물장(bizcard) 것 → 없음 */
  function key() { var k = ''; try { k = localStorage.getItem('kts_deep_txkey') || ''; } catch (e) { } return k || (g.KTS_TX && g.KTS_TX.key()) || ''; }
  var SVC = { '상업·업무': 'RTMSDataSvcNrgTrade', '토지': 'RTMSDataSvcLandTrade', '단독·다가구': 'RTMSDataSvcSHTrade' };
  var WHY = { key: '실거래 자료를 지금 불러올 수 없습니다 — 잠시 뒤 다시 시도해 주세요', limit: '지금은 실거래 조회가 많아 잠시 불러올 수 없습니다 — 잠시 뒤 다시 시도해 주세요', http: '실거래 서버가 응답하지 않습니다 — 잠시 뒤 다시 시도해 주세요' };
  function fail(code) { var e = new Error(code); e.code = code; return e; }
  function slim(r, svc) {                    /* 실제 응답 이름: 상업·업무 = buildingAr·plottageAr, 토지 = dealArea, 단독 = totalFloorAr */
    var land = svc === 'RTMSDataSvcLandTrade', area = n(r.buildingAr) || n(r.dealArea) || n(r.totalFloorAr) || n(r.excluUseAr), share = s(r.shareDealingType), lot = land ? area : n(r.plottageAr);
    return { ym: s(r.dealYear) + '.' + ('0' + s(r.dealMonth)).slice(-2) + '.' + ('0' + s(r.dealDay)).slice(-2), umd: s(r.umdNm), jibun: s(r.umdNm) + ' ' + s(r.jibun), name: s(r.buildingName), use: s(r.buildingUse) || s(r.jimok) || s(r.houseType), zone: s(r.landUse),
      area: area, lot: lot, floor: s(r.floor), amt: n(r.dealAmount), share: share, kind: s(r.buildingType), whole: !!lot && !share && (land || svc === 'RTMSDataSvcSHTrade' || s(r.buildingType) === '일반'), src: 'RTMS' };
  }
  function month(svc, lawd, ym, fresh) {
    var ck = 'kts_deep_tx_' + lawd + '_' + ym + '_' + svc, hit = ls(ck);
    if (hit && !fresh && Date.now() - hit.t < 30 * 864e5) return Promise.resolve(hit.a);
    var k = key(), url = BASE + svc + '/get' + svc + '?serviceKey=' + (k.indexOf('%') >= 0 ? k : encodeURIComponent(k)) + '&LAWD_CD=' + lawd + '&DEAL_YMD=' + ym + '&numOfRows=1000&pageNo=1&_type=json';
    if (g.KTS_GOV && g.KTS_GOV.dg) url = g.KTS_GOV.dg(url);      /* 044 — 공용 통로 */
    function go(left) {
      return fetch(url, { cache: 'no-store' }).then(function (r) { return r.text().then(function (t) {
        var j = null; try { j = JSON.parse(t); } catch (e) { }
        var rc = j && j.response && j.response.header && String(j.response.header.resultCode);
        if (rc === '000' || rc === '00') { var it = ((j.response.body || {}).items || {}).item || []; return Array.isArray(it) ? it : [it]; }
        if (/LIMITED_NUMBER|quota|rate limit/i.test(t) || r.status === 429 || rc === '22') throw fail('limit');
        if (/SERVICE_?KEY|Unauthorized|Forbidden/i.test(t) || r.status === 401 || r.status === 403 || /^(20|30|31)$/.test(rc)) throw fail('key');
        throw fail('http');
      }); }).catch(function (e) {
        if (e.code === 'limit' || e.code === 'key') throw e;
        if (left > 1) return wait(400).then(function () { return go(left - 1); });
        throw fail('http');
      });
    }
    return go(3).then(function (a) {
      a = a.filter(function (r) { return s(r.cdealType) !== 'O'; }).map(function (r) { return slim(r, svc); }).filter(function (r) { return r.amt; });      /* 해제된 거래는 뺀다 */
      ls(ck, { t: Date.now(), a: a }); return wait(150).then(function () { return a; });
    });
  }
  /* o: {pnu, jibun, zone, kind, months, fresh, on(진행), stopped()} → {ok, rows, scope, got, failed, why} */
  function tx(o) {
    var lawd = s(o.pnu).slice(0, 5), svc = SVC[o.kind] || SVC['상업·업무'], yms = [], d = new Date(), all = [], got = 0, failed = 0, why = '';
    if (!key()) return Promise.resolve({ ok: false, why: WHY.key, rows: [], got: 0 });
    if (!/^\d{5}$/.test(lawd)) return Promise.resolve({ ok: false, why: '지번을 찾지 못해 실거래를 받을 수 없습니다', rows: [], got: 0 });
    for (var i = 0; i < o.months; i++) { var m = new Date(d.getFullYear(), d.getMonth() - i, 1); yms.push('' + m.getFullYear() + ('0' + (m.getMonth() + 1)).slice(-2)); }
    function step(i) {
      if (i >= yms.length || o.stopped()) return Promise.resolve();
      o.on(i + 1, yms.length);
      return month(svc, lawd, yms[i], o.fresh && i < 2).then(function (a) { got++; all = all.concat(a); }, function (e) { why = WHY[e.code] || WHY.http; failed++; if (e.code !== 'http' || failed >= 3 && !got) i = yms.length; }).then(function () { return step(i + 1); });
    }
    return step(0).then(function () {
      var dong = (/(\S+[동리가읍면])\s+(?:산\s?)?\d/.exec(o.jibun) || [])[1] || '', no = (/(\d+(?:-\d+)?)\s*$/.exec(s(o.jibun)) || [])[1], near = all.filter(function (r) { return dong && r.umd.split(' ').pop() === dong; }), scope = dong;
      if (!near.length) { near = all; scope = '같은 시·군·구'; }
      var z = s(o.zone).replace(/지역$/, ''), same = z ? near.filter(function (r) { return r.zone === z || r.zone === o.zone; }) : [];
      if (same.length) { near = same; scope += ' ' + z; }
      near.forEach(function (r) { r.same = !!no && r.umd.split(' ').pop() === dong && r.jibun.split(' ').pop() === no; });
      near.sort(function (a, b) { return b.same - a.same || (a.ym < b.ym ? 1 : -1); });
      return { ok: got > 0, rows: near, scope: scope, got: got, failed: failed, want: yms.length, svc: svc, total: all.length, why: why };
    });
  }

  /* ── 등기부 PDF → 표의 칸만. 원문 글자는 돌려주지 않는다 ── */
  function deed(file) {
    return g.KTS_DEED.pdfText(file).then(function (t) {
      var R = g.KTS_DEED.parse(t); t = '';
      if (!R.ok) return { ok: false, why: '등기부로 읽히지 않습니다. 손으로 적어 주세요' };
      function c(a, k) { return a.filter(function (x) { return x === k; }).length; }
      return { ok: true, debts: R.mort.map(function (m, i) { return { no: i + 1, date: '', bank: m.who ? g.KTS_DEED.mask(m.who) : '미확인', debtor: '', max: m.won ? m.won / 10000 : null, principal: null, note: '등기부에서 읽음 · 실제 원금 미확인' }; }),
        risks: { '가압류': c(R.seize, '가압류'), '압류': c(R.seize, '압류'), '가처분': c(R.seize, '가처분'), '경매개시결정': R.auction ? 1 : 0, '신탁': c(R.other, '신탁') > 0, '지상권': c(R.other, '지상권'), '전세권': c(R.other, '전세권'), '임차권': c(R.other, '임차권') } };
    }).catch(function () { return { ok: false, why: 'PDF를 열지 못했습니다. 손으로 적어 주세요' }; });
  }

  /* ── 임대현황표 사진 ── */
  function rentPhoto(file) {
    return createImageBitmap(file).then(function (b) {
      var k = Math.min(1, 2200 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = b.width * k; c.height = b.height * k; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
      return fetch(HOST + '/api/rent-table-parse', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image: c.toDataURL('image/jpeg', .88), mimeType: 'image/jpeg' }) });
    }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j.ok) return { ok: false, why: j.message || '표를 읽지 못했습니다' };
      return { ok: true, unread: j.table.unread || [], bad: (j.checks || []).filter(function (c) { return c.ok === false; }).length, rows: j.table.rows.map(function (r) { return { room: [/^\d+$/.test(r.floor) ? r.floor + '층' : r.floor, r.room].filter(function (v, i, a) { return v && a.indexOf(v) === i; }).join(' '), use: r.use, pyeong: r.pyeong !== null ? r.pyeong : r.pyeongM2 ? Math.round(r.pyeongM2 / 3.305785 * 10) / 10 : null, deposit: r.deposit, rent: r.rent, mgmt: r.mgmt, from: r.from || '', to: r.to || '', vacant: r.vacant, note: r.unread ? '흐려서 못 읽음' : r.note }; }) };
    }).catch(function () { return { ok: false, why: '서버가 응답하지 않습니다. 손으로 적어 주세요' }; });
  }

  /* ── AI 문장 ── 기존 /api/rights 의 suji 갈래. 이름·주소는 보내지 않고, 보낸 값에 없는 숫자가 든 문장은 버린다 */
  function ai(d) {
    return fetch(HOST + '/api/rights', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'suji', data: d }) }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j.ok) throw 0; var o = g.KTS_RIGHTS_AI.guard(d, { head: j.doc.risk, why: j.doc.structure, look: [], next: [] });
      if (!o.head && !o.why) throw 0; return { risk: o.head, suji: o.why };
    });
  }
  g.DEEP_DATA = { gongbu: gongbu, tx: tx, deed: deed, rentPhoto: rentPhoto, ai: ai, key: key, kinds: Object.keys(SVC) };
})(window);
