/* 교환급매물 새 화면(시험판) — PC 와 휴대폰을 따로 그린다.
   자료: list.json · detail.json (tools/build_exchange_new.py 가 ../index.html 에서 뽑음) · docs/index.json (원본 PDF 목록)
   기록·전송 없음: 문의는 손님 폰의 문자 앱을 열거나 내용을 복사할 뿐이다. */
(function () {
  'use strict';
  var TEL = '010-2002-2899', KAKAO = '';                     /* 카톡 상담 주소(오픈채팅·채널)가 생기면 여기 한 줄 */
  var KINDS = ['토지·임야', '상가·빌딩', '주택·다가구', '숙박·호텔', '공장·창고', '오피스텔', '기타'];
  var app = $('#app'), PC = matchMedia('(min-width:900px)');
  var ALL = [], DET = null, DOCS = {}, F = { q: '', k: '', r: '', box: false };
  var map = null, pins = {}, live = null, turn = 0, shown = 0, keep = {}, last = null, y = 0, inside = false;
  function $(s, r) { return (r || document).querySelector(s); }
  function each(s, f) { Array.prototype.forEach.call(document.querySelectorAll(s), f); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var NUM = TEL.replace(/-/g, ''), CALL = 'tel:' + NUM;
  function toast(m) { var t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove('on'); }, 3200); }
  function known(v) { return !!v && !/확인 필요|미기재|상이|^매매$/.test(v); }
  function find(id) { return ALL.filter(function (x) { return x.id === id; })[0]; }
  function here() { var m = /^#\/m\/(\d{3})/.exec(location.hash); return m ? find(m[1]) : null; }
  function kko() { return KAKAO ? '<a class="btn" target="_blank" rel="noopener" href="' + esc(KAKAO) + '">카톡</a>' : '<button type="button" class="btn" data-kko>카톡</button>'; }

  /* ── 고르기 · 카드 ── */
  function pick(mode) {
    var q = F.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return ALL.filter(function (x) {
      if (mode === 'u' && !x.u || F.k && x.k !== F.k || F.r && x.r !== F.r) return false;
      var s = (x.t + ' ' + x.a + ' ' + x.k + ' ' + x.r).toLowerCase();
      return q.every(function (w) { return s.indexOf(w) >= 0; });
    });
  }
  function photo(x) {
    var u = x.u ? '<span class="u">급매</span>' : '';
    return x.ph ? '<span class="ph"><img class="p0" src="../img/p' + x.id + '.jpg" alt="" loading="lazy">' + u + '</span>' : '<span class="ph no">사진 준비 중' + u + '</span>';
  }
  function price(x) {
    if (known(x.eq)) return '<span class="pr"><small>실인수금</small>' + esc(x.eq.split(' · ')[0].replace(/^(에쿼티|잔가|실투자) /, '')) + '</span>';
    if (known(x.pr)) return '<span class="pr"><small>금액</small>' + esc(x.pr.split(' · ')[0].replace(/^매매 /, '')) + '</span>';
    return '<span class="pr q">금액은 상담으로 안내</span>';
  }
  function card(x) {
    return '<a class="card" href="#/m/' + x.id + '" data-id="' + x.id + '">' + photo(x) + '<span class="in">' + price(x) + '<span class="t">' + esc(x.t) + '</span><span class="m">' + esc(x.k) + ' · ' + esc(x.a || x.r || '소재지 확인 중') + '</span></span></a>';
  }
  function cards(a) { return a.map(card).join('') || '<div class="empty">조건에 맞는 매물이 없습니다.<br><button type="button" class="btn" data-reset>조건 모두 지우기</button></div>'; }
  function chips(mode) {
    return '<div class="chips" role="group" aria-label="물건 종류">' + [''].concat(KINDS).filter(function (k) {
      return !k || ALL.some(function (x) { return x.k === k && (mode !== 'u' || x.u); });
    }).map(function (k) { return '<button type="button" data-k="' + k + '" aria-pressed="' + (F.k === k) + '">' + (k || '전체') + '</button>'; }).join('') + '</div>';
  }
  function search(ph) { return '<form class="sb" role="search"><input type="search" name="q" value="' + esc(F.q) + '" placeholder="' + ph + '" aria-label="매물 검색"><button>검색</button></form>'; }
  function regions() {
    var r = ALL.map(function (x) { return x.r; }).filter(function (v, i, a) { return v && a.indexOf(v) === i; }).sort();
    return '<select data-r aria-label="지역"><option value="">전국</option>' + r.map(function (v) { return '<option' + (F.r === v ? ' selected' : '') + '>' + esc(v) + '</option>'; }).join('') + '</select>';
  }

  /* ── 지도 ── */
  function makeMap(onPin) {
    var el = $('#map');
    if (!window.L) { el.innerHTML = '<p class="load">지도를 불러오지 못했습니다. 목록으로 봐 주세요.</p>'; return; }
    map = L.map(el, { zoomControl: false }).setView([36.4, 127.9], 7);
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
    function far() { el.classList.toggle('far', map.getZoom() < 10); }      /* 멀리서는 점, 가까이서는 금액 */
    map.on('zoomend', far); far(); map.onPin = onPin;
  }
  function drawPins(a, fit) {
    Object.keys(pins).forEach(function (k) { pins[k].remove(); }); pins = {};
    var at = {}, pts = [];
    a.forEach(function (x) {
      if (!x.ll) return;
      var k = x.ll.join(), n = at[k] = (at[k] || 0) + 1, p = [x.ll[0] + (n - 1) * 0.0016, x.ll[1]];       /* 같은 동네 좌표는 살짝 벌린다 */
      var lab = known(x.eq) ? x.eq.split(' ')[0] : x.k.split('·')[0];
      pins[x.id] = L.marker(p, { title: x.t, alt: x.t, riseOnHover: true, zIndexOffset: x.u ? 500 : 0,
        icon: L.divIcon({ className: '', iconSize: [0, 0], html: '<span class="pin' + (x.u ? ' u' : '') + '">' + esc(lab) + '</span>' }) })
        .on('click', function () { map.onPin(x); }).addTo(map);
      pts.push(p);
    });
    if (fit && pts.length) map.fitBounds(pts, { padding: [46, 46], maxZoom: 13, animate: false });
  }
  function hot(id) {
    Object.keys(pins).forEach(function (k) { var e = pins[k].getElement(), s = e && e.querySelector('.pin'); if (s) s.classList.toggle('on', k === id); });
    each('.card.on', function (c) { c.classList.remove('on'); });
    var c = $('.ls .card[data-id="' + id + '"]'); if (c) c.classList.add('on'); return c;
  }
  var NOTE = '<div class="mapnote">위치는 동네 단위 참고입니다 · 지도에 <b data-pn></b>건</div>';
  /* 목록·건수·핀을 한 번에. how: fit=핀에 맞춰 지도 이동 · list=목록만(지도를 움직였을 때) */
  function fill(mode, how) {
    var all = pick(mode), a = all;
    if (map && how !== 'list') drawPins(all, how === 'fit');
    if (map && F.box) { var b = map.getBounds(); a = all.filter(function (x) { return x.ll && b.contains(x.ll); }); }
    var gl = $('.gl'), n = $('[data-n]'), pn = $('[data-pn]');
    if (gl) gl.innerHTML = cards(a);
    if (n) n.innerHTML = (mode === 'u' ? '급매물' : '교환매물') + ' <b>' + a.length + '</b>건';
    if (pn) pn.textContent = all.filter(function (x) { return x.ll; }).length;
  }

  /* ── PC ── */
  function pcHead(cur) {
    return '<header><div><a class="logo" href="#/">교환<b>급매물</b><span class="tst">시험판</span></a><nav aria-label="주 메뉴">' +
      [['x', '교환매물'], ['u', '급매물'], ['map', '지도검색'], ['cases', '성사사례'], ['about', '회사소개']].map(function (m) {
        return '<a href="#/' + m[0] + '"' + (cur === m[0] ? ' aria-current="page"' : '') + '>' + m[1] + '</a>'; }).join('') +
      '</nav><button type="button" class="btn org" data-sell>매물 내놓기</button></div></header>';
  }
  var FOOT = '<footer><div>KTS 교환연구소 · 케이티에스 · 교환 전문 <a href="' + CALL + '">' + TEL + '</a> · <a href="/privacy.html">개인정보 처리방침</a><br>접수 원문을 바탕으로 정리한 자료입니다. 계약 전 공부 원본을 꼭 확인해 주세요. 위성·지도 이미지 © Esri, Maxar, OpenStreetMap contributors</div></footer>';
  function pcHome() {
    var ready = ALL.filter(function (x) { return x.ph && known(x.eq); }), u = ALL.filter(function (x) { return x.u; }).length;
    app.innerHTML = pcHead('') + '<section class="hero"><div><h1>안 팔리는 부동산,<br>맞는 상대와 바꾸세요</h1><p>전국 교환매물 ' + ALL.length + '건을 지도와 사진으로 보고 바로 상담합니다.</p>' +
      '<div class="big2"><a href="#/x"><b>교환 상대 찾기</b><span>교환 가능한 매물 ' + ALL.length + '건</span></a><a class="u" href="#/u"><b>급매물 보기</b><span>급매로 접수된 매물 ' + u + '건</span></a></div>' +
      search('지역이나 물건을 적어 보세요 (예: 용인 토지)') + '</div></section>' +
      '<section class="sec"><div class="hd"><h2>급매물</h2><a href="#/u">급매물 모두 보기</a></div><div class="g4">' + cards(ready.filter(function (x) { return x.u; }).slice(0, 4)) + '</div></section>' +
      '<section class="sec"><div class="hd"><h2>교환매물</h2><a href="#/x">교환매물 모두 보기</a></div><div class="g4">' + cards(ready.filter(function (x) { return !x.u; }).slice(0, 8)) + '</div></section>' + FOOT;
  }
  function pcList(mode) {
    app.innerHTML = pcHead(mode) + '<div class="bar">' + search('지역·물건 이름') + regions() + chips(mode) + '</div>' +
      '<div class="split"><div class="mw"><div class="map" id="map"></div>' + NOTE + '</div><div class="ls"><div class="cnt"><span data-n></span><label><input type="checkbox" data-box' + (F.box ? ' checked' : '') + '>지도에 보이는 곳만</label></div><div class="gl"></div></div></div>';
    var sp = $('.split'), ls = $('.ls');
    sp.style.height = 'calc(100vh - ' + Math.round(sp.getBoundingClientRect().top + scrollY) + 'px)';
    makeMap(function (x) { var c = hot(x.id); if (c) ls.scrollTop += c.getBoundingClientRect().top - ls.getBoundingClientRect().top - 60; });
    fill(mode, 'fit');
    if (map) map.on('moveend', function () { if (F.box) fill(mode, 'list'); });
    ls.addEventListener('mouseover', function (e) { var c = e.target.closest('.card'); if (c && !c.classList.contains('on')) hot(c.dataset.id); });
  }

  /* ── 휴대폰 ── */
  var ICON = {
    x: '<path d="M3 11l9-7 9 7v9h-6v-6H9v6H3z"/>', map: '<path d="M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.4"/>',
    sell: '<path d="M12 5v14M5 12h14"/>', more: '<path d="M4 7h16M4 12h16M4 17h16"/>'
  };
  var CALL3 = '<div class="call3"><a class="btn" href="' + CALL + '">전화</a>' + kko() + '<button type="button" class="btn org" data-ask>간편 문의</button></div>';
  function tabb(cur) {
    return '<nav class="tabb" aria-label="아래 메뉴">' + [['x', '홈'], ['map', '지도'], ['sell', '매물 내놓기'], ['more', '더보기']].map(function (m) {
      return '<a href="#/' + m[0] + '"' + (cur === m[0] ? ' aria-current="page"' : '') + '><svg viewBox="0 0 24 24" aria-hidden="true">' + ICON[m[0]] + '</svg>' + m[1] + '</a>'; }).join('') + '</nav>';
  }
  function seg(mode, pre) {
    return '<div class="seg"><a href="#/' + pre + 'x"' + (mode !== 'u' ? ' aria-current="page"' : '') + '>교환매물</a><a class="u" href="#/' + pre + 'u"' + (mode === 'u' ? ' aria-current="page"' : '') + '>급매물</a></div>';
  }
  var MLOGO = '<div class="l"><a class="logo" href="#/x">교환<b>급매물</b><span class="tst">시험판</span></a></div>';
  function moList(mode) {
    app.innerHTML = '<div class="mh">' + MLOGO + seg(mode, '') + search('지역·물건 검색') + '</div>' + chips(mode) + '<div class="cnt"><span data-n></span>' + regions() + '</div><div class="gl"></div>' + CALL3 + tabb('x');
    fill(mode);
  }
  function moMap(mode) {
    app.innerHTML = '<div class="mmap"><div class="mh">' + seg(mode, 'map/') + '</div><div class="map" id="map"></div>' + NOTE + '<div class="peek"></div></div>' + tabb('map');
    makeMap(function (x) { hot(x.id); $('.peek').innerHTML = card(x); $('.mapnote').hidden = true; });
    fill(mode, 'fit');
  }

  /* ── 상세 ── */
  var LOT = /^(.*?[가-힣0-9]+(?:동|리|가|로|길|읍|면)\s*(?:산\s*)?\d+(?:-\d+)?)(?![\d평㎡만억호층])/;       /* exchange-tour.js 와 같은 규칙 */
  function lot(a) { var m = LOT.exec(a.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim()); return m ? m[1] : ''; }
  function ps(a) { return a.map(function (p) { return '<p>' + (p[0] ? '<b>' + esc(p[0]) + '</b> ' : '') + esc(p[1]) + '</p>'; }).join(''); }
  function dl(rows) { return rows.length ? '<dl>' + rows.map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl>' : ''; }
  function docs(x, d) {
    function g(rows, re) { return rows.filter(function (r) { return re.test(r[0]) && !/^(원문 미기재|확인 필요|건축물대장 열람으로 확인|표제부·전유부 확인 필요)$/.test(r[1]); }); }
    var deed = d.rep.filter(function (r) { return /등기/.test(r[0]); })[0], has = DOCS[x.id] || {};
    return [
      ['토지대장', '토지대장', '지번·지목·면적', dl(g(d.land, /지번|지목/).concat(g(d.bld, /대지면적/))), 'https://www.gov.kr/', '정부24'],
      ['건축물대장', '건축물대장', '용도·규모·층수', dl(g(d.bld, /용도|규모|층수|사용승인|위반/)), 'https://www.eais.go.kr/', '세움터'],
      ['등기사항전부증명서', '등기', '소유권·근저당', deed ? ps(deed[1]) : '', 'https://www.iros.go.kr/', '인터넷등기소'],
      ['토지이용계획확인원', '토지이용', '용도지역·행위제한', dl(g(d.land, /용도지역/)), 'https://www.eum.go.kr/', '토지이음']
    ].map(function (r) {
      var pdf = has[r[1]];
      return '<details><summary>' + r[0] + '<i>' + (pdf ? '원본 있음' : r[2]) + '</i></summary><div class="b">' + (r[3] || '<p>접수 자료에 이 항목이 없습니다. 상담 때 확인해 드립니다.</p>') +
        '<div class="row">' + (pdf ? '<a class="btn nav" target="_blank" rel="noopener" href="docs/' + encodeURIComponent(pdf) + '">원본 PDF 열기</a>' : '<button type="button" class="btn" data-ask="' + r[0] + ' 원본을 보고 싶습니다.">원본 PDF 요청하기</button>') +
        '<a class="btn" target="_blank" rel="noopener" href="' + r[4] + '">' + r[5] + '에서 열람</a></div></div></details>';
    }).join('');
  }
  function detail(id) {
    var x = find(id), my = turn;
    if (!x) return page('매물을 찾을 수 없습니다', '<p>주소가 바뀌었거나 거래가 끝난 매물입니다.</p><div class="row"><a class="btn nav" href="#/x">매물 목록으로</a></div>');
    (DET ? Promise.resolve(DET) : fetch('detail.json?v=1').then(function (r) { if (!r.ok) throw 0; return r.json(); })).then(function (D) {
      DET = D; if (my !== turn) return;
      var d = D[id], n = [];
      if (known(x.eq)) n.push(['실인수금', x.eq]);
      if (known(x.pr)) n.push(['금액', x.pr]);
      if (x.ltv) n.push(['LTV', x.ltv]);
      if (!n.length) n.push(['금액', '원문에 금액이 없습니다. 상담으로 확인해 드립니다.']);
      var top = '<div class="top"><div class="lab">' + (x.u ? '<span class="tagu">급매</span>' : '') + '<span>' + esc(x.k) + '</span><span>매물번호 ' + x.id + '</span></div><h1>' + esc(x.t) + '</h1><p class="ad">' + esc(x.a || x.r || '소재지는 상담 때 안내합니다') + '</p></div>';
      var nums = '<div class="nums' + (n.some(function (r) { return r[1].length > 12; }) ? ' long' : '') + '">' + n.map(function (r) { return '<div><span>' + r[0] + '</span><b>' + esc(r[1]) + '</b></div>'; }).join('') + '</div>';
      var med = '<section class="med" aria-label="매물 둘러보기"><div class="tabs" role="tablist">' + [['ph', '사진'], ['3d', '3D 보기'], ['rv', '리얼리티뷰'], ['dr', '드론뷰']].map(function (t) {
        return '<button type="button" role="tab" data-t="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div><div id="stage" role="tabpanel"></div></section>';
      var rest = d.rep.filter(function (r) { return !/등기/.test(r[0]); });
      var body = '<section class="box"><h2>4대 공부</h2><p class="why">하나씩 눌러 펼쳐 보세요. 요약은 접수 원문 기준이며 원본과 다를 수 있습니다.</p>' + docs(x, d) + '</section>' +
        (rest.length ? '<section class="box"><h2>' + (x.ph ? '권리·자금 분석' : '접수 내용') + '</h2><p class="why">' + esc(d.badge) + '</p>' + rest.map(function (r) { return '<details><summary>' + esc(r[0]) + '</summary><div class="b">' + ps(r[1]) + '</div></details>'; }).join('') + '</section>' : '') +
        '<div class="row end"><button type="button" class="btn" data-print>인쇄·PDF 저장</button><button type="button" class="btn" data-share>링크 복사</button></div><p class="fine">지목·용도지역의 추정 표기는 공식 확정이 아닙니다. 위성·지도 이미지 © Esri, Maxar, OpenStreetMap contributors</p>';
      app.innerHTML = PC.matches
        ? pcHead(x.u ? 'u' : 'x') + '<div class="dt"><main><a class="back" href="#/x" data-back>← 목록으로</a>' + top + nums + med + body + '</main><aside class="side" aria-label="상담"><small>이 매물 상담</small><a class="tel" href="' + CALL + '">' + TEL + '</a><a class="btn nav" href="' + CALL + '">전화하기</a>' + kko() + '<button type="button" class="btn org" data-ask>간편 문의</button><hr><small>' + esc(x.k) + ' · 매물번호 ' + x.id + '</small>' + price(x) + '</aside></div>' + FOOT
        : '<div class="dbar"><a class="back" href="#/x" data-back>← 목록</a><span>' + esc(x.t) + '</span></div><div class="dt">' + med + top + '<div class="pad">' + nums + body + '</div></div>' + CALL3;
      show(x, 'ph');
    }).catch(function () {
      if (my === turn) page('매물 내용을 불러오지 못했습니다', '<p>인터넷 연결을 확인하고 다시 눌러 주세요.</p><div class="row"><button type="button" class="btn nav" data-reload>다시 불러오기</button><a class="btn" href="' + CALL + '">전화 ' + TEL + '</a></div>');
    });
  }

  /* 둘러보기 탭 — 한 번에 하나만 켜고, 바꾸거나 나가면 끈다 */
  function kill() { shown++; if (live) { try { live.destroy(); } catch (e) {} live = null; } }
  function script(u) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = function () { s.remove(); no(); }; document.body.appendChild(s); }); }
  function show(x, t, sample) {
    kill(); var st = $('#stage'), my = shown;
    each('.tabs button', function (b) { b.setAttribute('aria-selected', b.dataset.t === t); });
    function none(h, p, b) { st.innerHTML = '<div class="none"><b>' + h + '</b><p>' + p + '</p>' + (b || '') + '</div>'; }
    function fail() { if (my === shown) none('화면을 불러오지 못했습니다', '잠시 뒤 다시 눌러 주세요.'); }
    function box(note) { st.innerHTML = (note || '') + '<div class="stagebox"></div>'; return $('.stagebox', st); }
    if (t === 'ph') {
      if (!x.ph) return none('사진을 준비하고 있습니다', '급하시면 전화로 현장 사진을 요청해 주세요.');
      st.innerHTML = '<div class="pics">' + ['위성 사진', '항공뷰', '지도'].map(function (n, i) {
        return '<figure><span class="ph"><img class="p' + i + '" src="../img/p' + x.id + '.jpg" alt="' + n + '"></span><figcaption>' + n + (PC.matches ? '' : ' · ' + (i + 1) + '/3') + '</figcaption></figure>'; }).join('') + '</div>';
      return;
    }
    if (t === 'dr') {
      var q = lot(x.a), el; if (!q) return none('드론뷰는 지번이 있어야 열립니다', '이 매물은 지번을 확인하는 중입니다.');
      el = box();
      (window.KTSDrone ? Promise.resolve() : script('/shared/drone3d.js?v=20261212a')).then(function () { if (my === shown) live = window.KTSDrone.view(el, { q: q }); }).catch(fail);
      return;
    }
    /* 3D = 360° 한 바퀴 · 리얼리티뷰 = 실제 사진을 이어 걷기. 매물 투어 번호는 EX-001 */
    var id = 'EX-' + x.id, want = t === '3d' ? /^360$/ : /^(multi|single)$/;
    window.KTSTourData.ready(function () {
      if (my !== shown) return;
      var i = window.KTSTourData.info(id), ok = i && want.test(i.type);
      if (!ok && !sample) return none('아직 촬영 전입니다', '이 매물의 ' + (t === '3d' ? '3D 화면' : '리얼리티뷰') + '은 촬영하면 여기에 나옵니다.', '<button type="button" class="btn" data-smp="' + t + '">예시로 보기</button>');
      var base = window.KTSTourData.base(ok ? id : t === '3d' ? 'SAMPLE-360' : 'BN-2051'), el = box(ok ? '' : '<div class="smp">예시 화면입니다. 이 매물의 실제 모습이 아닙니다.</div>');
      fetch(base + 'tour.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) { if (my === shown) live = window.KTSTour.view(el, j, base); }).catch(fail);
    });
  }

  /* ── 글 화면 ── */
  function page(h, b, cur) {
    var m = '<main class="page"><h1>' + h + '</h1>' + b + '</main>';
    app.innerHTML = PC.matches ? pcHead(cur) + m + FOOT : '<div class="mh">' + MLOGO + '</div>' + m + CALL3 + tabb(cur === 'sell' ? 'sell' : 'more');
  }
  var PAGES = {
    cases: ['성사사례', '<p>실제로 계약이 끝난 교환 사례만 싣습니다. 지금 자료를 정리하고 있습니다.</p><div class="row"><a class="btn nav" href="#/x">교환매물 보기</a><button type="button" class="btn" data-ask="제 부동산도 교환이 가능한지 궁금합니다.">가능한지 물어보기</button></div>'],
    about: ['회사소개', '<p>KTS 교환연구소는 부동산 교환과 급매를 전문으로 다룹니다. 매물마다 4대 공부와 자금 구조를 함께 정리해 보여 드립니다.</p><ul><li>상호: 케이티에스</li><li>상담: <a href="' + CALL + '"><b>' + TEL + '</b></a></li></ul><div class="row"><a class="btn nav" href="' + CALL + '">전화 상담</a><button type="button" class="btn org" data-sell>매물 내놓기</button></div>'],
    sell: ['매물 내놓기', '<p>주소, 원하는 금액, 남은 대출, 바꾸고 싶은 물건을 알려 주세요. 이 네 가지로 검토를 시작합니다.</p><div class="row"><button type="button" class="btn org" data-sell>간단히 적어 보내기</button><a class="btn" href="' + CALL + '">전화로 말하기</a></div>'],
    more: ['더보기', '<div class="row col"><a class="btn" href="#/cases">성사사례</a><a class="btn" href="#/about">회사소개</a><a class="btn" href="/gongbu/">4대 공부 조회</a><a class="btn" href="/privacy.html">개인정보 처리방침</a></div>']
  };

  /* ── 문의 ── */
  var dlg = $('#ask'), form = $('#askF');
  function body() {
    return ['[교환급매물 ' + $('#askT').textContent + ']', $('#askA').textContent, form.nm.value && '이름: ' + form.nm.value, form.ph.value && '연락처: ' + form.ph.value, form.tx.value].filter(Boolean).join('\n');
  }
  function sync() { $('#askS').href = 'sms:' + NUM + '?&body=' + encodeURIComponent(body()); }
  function ask(txt, sell) {
    var x = here();
    $('#askT').textContent = sell ? '매물 내놓기' : '간편 문의';
    $('#askA').textContent = !sell && x ? '매물 ' + x.id + ' · ' + x.t : '';
    form.tx.value = sell ? '주소: \n원하는 금액: \n남은 대출·보증금: \n바꾸고 싶은 물건: ' : txt || (x ? '이 매물 조건과 교환 가능 여부를 알고 싶습니다.' : '');
    $('#askS').hidden = PC.matches;
    $('.hint', dlg).textContent = '적으신 내용은 저장되지 않습니다. ' + (PC.matches ? '복사한 뒤 ' + TEL + '으로 문자를 보내 주세요.' : '문자 앱이 열리면 직접 [보내기]를 눌러 주세요.');
    sync(); dlg.showModal();
  }
  function copy(t, ok) {
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast(ok); }, function () { toast('복사가 막혀 있습니다. 글을 길게 눌러 복사해 주세요.'); });
  }
  form.addEventListener('input', sync);
  $('#askC').onclick = function () { dlg.close(); copy(body(), '복사했습니다. ' + TEL + '으로 보내 주세요.'); };

  /* ── 길 찾기 ── */
  function parts() { return location.hash.replace(/^#\/?/, '').split('/'); }
  function mode() { var p = parts(); return p[0] === 'u' || p[1] === 'u' && !PC.matches ? 'u' : p[0] === 'map' ? 'map' : 'x'; }
  function route() {
    var p = parts(), h = p.join('/'), pc = PC.matches;
    if (last !== null) keep[last] = $('.ls') ? $('.ls').scrollTop : y;
    turn++; kill(); if (map) { map.remove(); map = null; } pins = {}; if (dlg.open) dlg.close();
    document.body.className = pc ? 'pc' : 'mo' + (p[0] === 'm' ? ' det' : '');
    if (p[0] === 'm') detail(p[1]);
    else if (PAGES[p[0]]) page(PAGES[p[0]][0], PAGES[p[0]][1], p[0]);
    else if (p[0] === 'map' && !pc) moMap(mode());
    else if (!pc) moList(mode());
    else if (h) pcList(mode()); else pcHome();
    last = h; var to = p[0] === 'm' ? 0 : keep[h] || 0;
    if ($('.ls')) { $('.ls').scrollTop = to; to = 0; }
    scrollTo(0, to);
  }
  history.scrollRestoration = 'manual';
  addEventListener('scroll', function () { y = scrollY; }, { passive: true });
  document.addEventListener('submit', function (e) {
    if (!e.target.matches('.sb')) return;
    e.preventDefault(); F.q = e.target.q.value; e.target.q.blur();
    if ($('.gl')) fill(mode(), 'fit'); else location.hash = '#/x';
  });
  document.addEventListener('input', function (e) { if (e.target.name === 'q' && !e.target.value && $('.gl')) { F.q = ''; fill(mode(), 'fit'); } });
  document.addEventListener('change', function (e) {
    if (e.target.matches('[data-r]')) { F.r = e.target.value; fill(mode(), 'fit'); }
    if (e.target.matches('[data-box]')) { F.box = e.target.checked; fill(mode(), 'list'); }
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button,a'); if (!b) return; var d = b.dataset;
    if ('k' in d) { F.k = d.k; each('.chips button', function (c) { c.setAttribute('aria-pressed', c === b); }); fill(mode(), 'fit'); }
    else if ('reset' in d) { F = { q: '', k: '', r: '', box: false }; route(); }
    else if ('t' in d) show(here(), d.t);
    else if ('smp' in d) show(here(), d.smp, true);
    else if ('sell' in d) ask('', true);
    else if ('ask' in d) ask(d.ask);
    else if ('kko' in d) toast('카톡 상담 주소를 준비하고 있습니다. 전화나 문자로 먼저 받겠습니다.');
    else if ('close' in d) dlg.close();
    else if ('print' in d) print();
    else if ('share' in d) copy(location.href, '이 매물 주소를 복사했습니다.');
    else if ('reload' in d) location.reload();
    else if ('back' in d && inside) { e.preventDefault(); history.back(); }
  });
  /* 인쇄 때는 접힌 칸을 모두 펼친다 */
  addEventListener('beforeprint', function () { each('details:not([open])', function (x) { x.open = true; x.dataset.tmp = 1; }); });
  addEventListener('afterprint', function () { each('details[data-tmp]', function (x) { x.open = false; delete x.dataset.tmp; }); });
  addEventListener('hashchange', function () { inside = true; route(); });
  PC.addEventListener('change', route);
  addEventListener('pagehide', kill);

  Promise.all([
    fetch('list.json?v=1').then(function (r) { if (!r.ok) throw 0; return r.json(); }),
    fetch('docs/index.json').then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
  ]).then(function (a) {
    var o = { A: 0, B: 1, C: 2 }; DOCS = a[1];
    ALL = a[0].sort(function (x, y) { return o[x.g] - o[y.g] || known(y.eq) - known(x.eq) || (x.id < y.id ? -1 : 1); });   /* 자료가 갖춰진 매물 먼저 */
    route();
  }).catch(function () { app.innerHTML = '<p class="load">매물을 불러오지 못했습니다. 새로고침하거나 <a href="' + CALL + '"><b>' + TEL + '</b></a>로 전화해 주세요.</p>'; });
})();
