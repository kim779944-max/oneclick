/* 교환·급매 PC 화면 (2026-12-28) — 1025px 넘는 창에서만 만든다. 폰 화면·폰 코드는 그대로 둔다.
   자료는 시험판과 같은 ../new/list.json (다른 중개사 번호·내부 메모가 빠진 목록). 못 받으면 원래 화면 카드에서 읽는다. */
(function () {
  'use strict';
  var MQ = matchMedia('screen and (min-width:1025px)'), TEL = '010-2002-2899', BASE = document.currentScript.src.replace(/pc\/pc\.js.*$/, '');
  var KINDS = ['토지·임야', '상가·빌딩', '주택·다가구', '숙박·호텔', '공장·창고', '오피스텔', '기타'];
  var ALL = [], F = { k: '', r: '', w: '', u: false }, shown = 12, made = false, map = null, pins = {}, backY = 0;
  var home = document.getElementById('view-home'), dv = document.getElementById('view-detail'), pc, head, toast;
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function known(v) { return !!v && !/확인|미기재|상이|^매매$/.test(v); }
  function say(t) { toast.textContent = t; toast.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(function () { toast.classList.remove('on'); }, 2600); }
  function copy() {
    function ok() { say(TEL + ' 번호를 복사했어요'); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(TEL).then(ok, function () { say('전화 ' + TEL); }); else say('전화 ' + TEL);
  }
  /* "1억 6,000만" → 1.6 */
  function eok(s) { var m = /([\d.,]+)\s*억(?:\s*([\d,]+)\s*만)?/.exec(s || ''); if (m) return parseFloat(m[1].replace(/,/g, '')) + (m[2] ? +m[2].replace(/,/g, '') / 1e4 : 0); m = /([\d,]+)\s*만/.exec(s || ''); return m ? +m[1].replace(/,/g, '') / 1e4 : null; }
  function money(x) { return known(x.eq) ? x.eq.split(' · ')[0].replace(/^(에쿼티|잔가|실투자|갭) /, '') : ''; }

  function card(x) {
    var u = x.u ? '<span class="ur">급매</span>' : '', src = BASE + 'img/p' + x.id + '.jpg', m = money(x), p = !m && known(x.pr) ? x.pr.split(' · ')[0].replace(/^매매 /, '') : '';
    return '<a class="pcard" href="#m' + x.id + '" data-id="' + x.id + '">' +
      (x.ph ? '<span class="im"><img src="' + src + '" alt="" loading="lazy"><img src="' + src + '" alt="" loading="lazy">' + u + '</span>' : '<span class="im no">사진 준비 중' + u + '</span>') +
      (m || p ? '<span class="won">' + esc(m || p) + '<small>' + (m ? '실인수금' : '금액') + '</small></span>' : '<span class="won q">금액은 상담으로 안내</span>') +
      '<span class="nm">' + esc(x.t) + '</span><span class="wh">' + esc(x.k) + ', ' + esc(x.a || x.r) + '</span></a>';
  }
  /* 대문 썸네일: 종류와 지역이 겹치지 않게 세 개 */
  function faces() {
    var out = [], a = ALL.filter(function (x) { return x.ph && money(x); }), seen = {};
    [1, 0].forEach(function (strict) { a.forEach(function (x) { if (out.length < 3 && out.indexOf(x) < 0 && !(strict && (seen[x.k] || seen[x.r]))) { out.push(x); seen[x.k] = seen[x.r] = 1; } }); }); return out;
  }
  function thumb(x) { return '<a class="th" href="#m' + x.id + '" data-id="' + x.id + '"><span><img src="' + BASE + 'img/p' + x.id + '.jpg" alt=""></span><b>' + esc(money(x)) + '</b><i>' + esc(x.r + ' ' + x.k) + '</i></a>'; }
  function pick(o) {
    var f = Object.assign({}, F, o);
    return ALL.filter(function (x) {
      if (f.u && !x.u || f.k && x.k !== f.k || f.r && x.r !== f.r) return false;
      if (f.w) { var v = eok(money(x)), b = f.w.split('-'); if (v == null || v < +b[0] || v >= +b[1]) return false; }
      return true;
    });
  }
  function opt(v, t, cur) { return '<option value="' + esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + esc(t) + '</option>'; }
  /* 고를 수 있는 것만 보여 준다: 골랐는데 빈 목록이 나오는 일이 없다 */
  var WON = [['0-1', '1억 아래'], ['1-5', '1억~5억'], ['5-10', '5억~10억'], ['10-30', '10억~30억'], ['30-99999', '30억 이상']];
  function wons(cur) { return opt('', '실인수금 전체', cur) + WON.filter(function (o) { return pick({ w: o[0] }).length; }).map(function (o) { return opt(o[0], o[1], cur); }).join(''); }
  function regions(cur) { var r = pick({ r: '' }).map(function (x) { return x.r; }).filter(function (v, i, a) { return v && a.indexOf(v) === i; }).sort(); return opt('', '전국', cur) + r.map(function (v) { return opt(v, v, cur); }).join(''); }

  function draw(fit) {
    var a = pick(), on = a.filter(function (x) { return x.ll; }).length;
    $('.gg', pc).innerHTML = a.slice(0, shown).map(card).join('') ;
    $('.moreb', pc).hidden = a.length <= shown; $('.moreb', pc).textContent = '매물 더 보기';
    $('.rst', pc).hidden = !(F.k || F.r || F.w || F.u); $('.mapw', pc).classList.toggle('nop', !on);
    $('.mapn', pc).textContent = on ? '위치는 동네 단위예요' : '이 물건들은 상담 때 위치를 알려 드려요';
    pc.querySelectorAll('.k').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.u ? F.u : !F.u && F.k === b.dataset.k); });
    $('.fr', pc).innerHTML = regions(F.r); $('.fw', pc).innerHTML = wons(F.w);
    if (map) pinsOf(a, fit);
  }
  function set(o) { for (var k in o) F[k] = o[k]; shown = 12; draw(true); }
  function goFind() { $('.find', pc).scrollIntoView(); }

  /* ── 지도: 목록이 가까워질 때 받는다 ── */
  function loadMap() {
    if (loadMap.on) return; loadMap.on = 1;
    var c = document.createElement('link'); c.rel = 'stylesheet'; c.href = BASE + 'new/vendor/leaflet.css'; document.head.appendChild(c);
    var s = document.createElement('script'); s.src = BASE + 'new/vendor/leaflet.js';
    s.onerror = function () { $('.mapn', pc).textContent = '지도를 불러오지 못했어요. 오른쪽 목록으로 봐 주세요.'; };
    s.onload = function () {
      map = L.map($('#pcmap'), { zoomControl: false, scrollWheelZoom: false }).setView([36.4, 127.9], 7);
      L.control.zoom({ position: 'bottomright' }).addTo(map);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(map);
      map.on('click', function () { map.scrollWheelZoom.enable(); }); pinsOf(pick(), true);
    };
    document.head.appendChild(s);
  }
  function pinsOf(a, fit) {
    Object.keys(pins).forEach(function (k) { pins[k].remove(); }); pins = {}; var at = {}, pts = [];
    a.forEach(function (x) {
      if (!x.ll) return; var k = x.ll.join(), n = at[k] = (at[k] || 0) + 1, p = [x.ll[0] + (n - 1) * .0016, x.ll[1]];
      pins[x.id] = L.marker(p, { title: x.t, alt: x.t, zIndexOffset: x.u ? 500 : 0, icon: L.divIcon({ className: '', iconSize: [0, 0], html: '<span class="pin' + (x.u ? ' u' : '') + '"></span>' }) }).bindPopup(card(x)).addTo(map); pts.push(p);
    });
    if (fit && pts.length) map.fitBounds(pts, { padding: [40, 40], maxZoom: 13, animate: false });
  }
  function hot(id, on) { var e = pins[id] && pins[id].getElement(), s = e && e.firstChild; if (s) s.classList.toggle('on', on); }

  /* ── 첫 화면과 목록 ── */
  function build() {
    var u = ALL.filter(function (x) { return x.u; }), best = u.filter(function (x) { return x.ph && money(x); }).slice(0, 8);
    pc.innerHTML = '<section class="ph1"><video class="sky" muted loop playsinline preload="auto" poster="' + BASE + 'pc/night63.jpg" aria-hidden="true" tabindex="-1"><source src="' + BASE + 'pc/night63_av1.mp4" type="video/mp4; codecs=av01.0.08M.08"><source src="' + BASE + 'pc/night63.mp4" type="video/mp4"></video><div class="say"><h1>안 팔리는 부동산,<br>맞는 상대와 바꾸세요</h1><p>전국의 교환·급매 물건을 사진으로 먼저 봅니다.</p></div>' +
      '<div class="ths">' + faces().map(thumb).join('') + '</div><small class="src">영상: 국토교통부 브이월드 3D 지도, 하늘과 불빛은 연출</small></section>' +
      '<section class="pcs"><div class="hh"><h2>급매로 나온 물건</h2><p>사진에 마우스를 올리면 주변까지 넓게 보여요.</p><button type="button" class="lk" data-u>급매물 모두 보기</button></div><div class="row4">' + best.map(card).join('') + '</div></section>' +
      '<section class="find"><h2>지도에서 찾기</h2><div class="flt"><button type="button" class="k" data-k="">전체</button><button type="button" class="k" data-u="1">급매</button>' +
      KINDS.filter(function (k) { return ALL.some(function (x) { return x.k === k; }); }).map(function (k) { return '<button type="button" class="k" data-k="' + k + '">' + k + '</button>'; }).join('') +
      '<select class="fr" aria-label="지역">' + '</select><select class="fw" aria-label="실인수금"></select></div>' +
      '<div class="two"><div class="mapw"><div id="pcmap"></div><p class="mapn"></p></div><div><p class="cnt"><span>사진을 누르면 자세히 볼 수 있어요</span><button type="button" class="lk rst">조건 지우기</button></p><div class="gg"></div><button type="button" class="moreb"></button></div></div></section>' +
      '<section class="tl"><h2>계약 전에 필요한 서류도<br>여기서 준비하세요</h2><a href="/gongbu/"><b>4대 공부</b><span>주소로 대장과 지적도 확인</span></a><a href="/contract/"><b>5초 계약서</b><span>빈칸만 채워 계약서 작성</span></a><a href="/namecard/"><b>전자명함</b><span>내 명함과 물건을 링크로 전달</span></a></section>' +
      '<footer class="pcf">KTS 교환연구소, 교환 전문 ' + TEL + ' <a href="/privacy.html">개인정보 처리방침</a><br>지도·위성 이미지 © Esri, Maxar, OpenStreetMap contributors. 접수 원문을 바탕으로 정리한 자료이니 계약 전 원본 서류를 확인하세요.</footer>';
    pc.addEventListener('click', function (e) {
      var b = e.target.closest('button,a.pcard,a.th'); if (!b) return;
      if (b.matches('a')) { backY = scrollY; return; }
      if (b.matches('.lk[data-u]')) { set({ u: true, k: '', r: '', w: '' }); goFind(); }
      else if (b.matches('.k')) set(b.dataset.u ? { u: !F.u, k: '', r: '', w: '' } : { k: b.dataset.k, u: false, r: '', w: '' });
      else if (b.matches('.rst')) set({ u: false, k: '', r: '', w: '' });
      else if (b.matches('.moreb')) { shown += 24; draw(false); }
    });
    $('.fr', pc).addEventListener('change', function (e) { set({ r: e.target.value }); }); $('.fw', pc).addEventListener('change', function (e) { set({ w: e.target.value }); });
    ['mouseover', 'mouseout'].forEach(function (n) { $('.gg', pc).addEventListener(n, function (e) { var c = e.target.closest('.pcard'); if (c) hot(c.dataset.id, n === 'mouseover'); }); });
    draw(false);
    new IntersectionObserver(function (es, o) { if (es[0].isIntersecting) { o.disconnect(); loadMap(); } }, { rootMargin: '700px' }).observe($('.find', pc));
    night();
  }

  /* ── 대문 동영상: 63빌딩 노을에서 보름달까지. 보일 때만 돌고, 움직임 줄이기 설정에서는 첫 장면에 멈춘다 ── */
  function night() {
    var m = $('.ph1 video', pc), seen = true; m.muted = true;  /* 끝 장면과 첫 장면이 같아서 그냥 이어 돌린다 */
    function go() { if (seen && !document.hidden && MQ.matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) { var p = m.play(); if (p) p.catch(function () { }); } else m.pause(); }
    new IntersectionObserver(function (es) { seen = es[0].isIntersecting; go(); }).observe(m); document.addEventListener('visibilitychange', go); MQ.addEventListener('change', go);
  }

  /* ── 상세: 왼쪽 내용, 오른쪽 따라다니는 금액·상담 ── */
  function detail() {
    var d = $('.detail', dv); if (!d || d.classList.contains('pcd') || !MQ.matches) return; d.classList.add('pcd');
    var L = document.createElement('div'), R = document.createElement('aside'), two = document.createElement('div'); L.className = 'pcl'; R.className = 'pcr'; two.className = 'pc2';
    var three = $('#threeD', d), gal = $('.gal', d), tabs = $('.kts-tour-tabs', d);
    var kids = [].slice.call(d.children).filter(function (e) { return e !== gal && e !== tabs && !e.matches('.gdots,.cbar,.nvhead,.kts-tour,.kts-tour-tabs,.pcb') && !(gal && e.contains(gal)); });
    kids.forEach(function (e) { if (e.matches('.nums,.nvgrid,.acts,.trow')) R.appendChild(e); else if (e !== three) L.appendChild(e); });
    var top = $('.dtop', L); if (three && top) top.after(three);
    var ask = document.createElement('div'); ask.className = 'ask'; ask.innerHTML = '<span>교환 조건 상담</span><b>' + TEL + '</b><button type="button">전화번호 복사</button>'; $('button', ask).onclick = copy;
    var ac = $('.acts', R); if (ac) ac.before(ask); else R.appendChild(ask);
    /* 새로 접수된 물건: 다른 분 연락처와 내부 메모는 PC 화면에 띄우지 않는다 */
    L.querySelectorAll('.ri').forEach(function (r) { if (/교환 전략|담당 연락처/.test($('summary', r).textContent)) r.remove(); });
    two.append(L, R); d.appendChild(two);
    var b = document.createElement('a'); b.className = 'pcb'; b.href = '#list'; b.textContent = '매물 목록으로'; d.prepend(b); if (scrollY < 200) scrollTo(0, 0);
  }
  function route() {
    if (!MQ.matches) return;
    if (/^#m\d{3}$/.test(location.hash)) { setTimeout(detail, 30); }
    else if (backY) { var y = backY; backY = 0; scrollTo(0, y); }
    bar();
  }
  function bar() { if (head) head.classList.toggle('solid', scrollY > 40); }

  function init() {
    if (made || !MQ.matches) return; made = true;
    var f = document.createElement('link'); f.rel = 'stylesheet'; f.href = 'https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700;900&display=swap'; document.head.appendChild(f);
    head = document.createElement('div'); head.id = 'pch'; head.className = 'pco';
    head.innerHTML = '<a class="lg" href="#list">교환·급매 전문관</a><nav aria-label="주 메뉴"><a href="#list" data-go="u">급매물</a><a href="#list" data-go="f">지도에서 찾기</a><a href="/gongbu/">4대 공부</a><a href="/contract/">5초 계약서</a><a href="/namecard/">전자명함</a></nav><button type="button" class="telb" title="누르면 번호를 복사합니다">' + TEL + '</button>';
    head.addEventListener('click', function (e) {
      if (e.target.closest('.telb')) return copy();
      if (e.target.closest('.lg')) { backY = 0; scrollTo(0, 0); return; }
      var g = e.target.closest('[data-go]'); if (!g) return; e.preventDefault(); backY = 0; if (/^#m/.test(location.hash)) location.hash = '#list';
      setTimeout(function () { set({ u: g.dataset.go === 'u', k: '', r: '', w: '' }); goFind(); }, 60);
    });
    toast = document.createElement('div'); toast.id = 'pct'; toast.className = 'pco'; toast.setAttribute('role', 'status');
    document.body.prepend(head); document.body.appendChild(toast);
    pc = document.createElement('div'); pc.id = 'pc'; pc.className = 'pco'; home.prepend(pc);
    addEventListener('scroll', bar, { passive: true }); addEventListener('hashchange', route); route();
    fetch(BASE + 'new/list.json?v=1').then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(function () {
      return [].map.call(document.querySelectorAll('#items .card,#newbox .card'), function (c) { var p = $('.pr', c), a = $('.lc', c), t = $('.ti', c); return { id: c.getAttribute('href').slice(2), t: t ? t.textContent : '', a: a ? a.textContent : '', k: c.dataset.k, r: c.dataset.r, ph: !c.classList.contains('nw'), eq: p ? p.textContent.replace('실인수금', '') : '', pr: '' }; });
    }).then(function (l) { ALL = l; build(); });
  }
  function flip() { init(); document.querySelectorAll('.pco').forEach(function (e) { e.hidden = !MQ.matches; e.style.display = MQ.matches ? '' : 'none'; }); if (MQ.matches) route(); else if (/^#m\d{3}$/.test(location.hash)) dispatchEvent(new Event('hashchange')); }
  MQ.addEventListener('change', flip); init();
})();
