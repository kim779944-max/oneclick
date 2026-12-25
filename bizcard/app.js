/* ==========================================================================
   KTS 전자명함 · 매물장 — 화면과 동작
   위 → 아래 4단 : ① 명함 ② 대표매물 ③ 전체 매물 + 문자 5초 ④ 상세 + AI 비서
   ========================================================================== */
(function (g) {
  'use strict';

  var K = { me: 'kts_bc_me', items: 'kts_bc_items', plan: 'kts_bc_plan', seen: 'kts_bc_seen',
            inq: 'kts_bc_inq', tip: 'kts_bc_tip', kb: 'kts_bc_kakaobar', shared: 'kts_bc_shared',
            inst: 'kts_bc_installed' };

  /* ---------------- 기본 도구 ---------------- */
  var $ = function (s, r) { return (r || document).querySelector(s) };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)) };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(n, d) {
    if (n == null || n === '' || !isFinite(+n)) return '—';
    return (+n).toLocaleString('ko-KR', { maximumFractionDigits: d == null ? 0 : d });
  }
  function money(v) {
    if (!v) return '가격 미정';
    var eok = Math.floor(v / 1e8), man = Math.round((v % 1e8) / 1e4);
    if (eok && man) return eok + '억 ' + man.toLocaleString('ko-KR') + '만';
    if (eok) return eok + '억';
    if (man >= 1) return man.toLocaleString('ko-KR') + '만';
    return num(v) + '원';
  }
  /* 357 — 이름 주소는 칸마다 퍼센트 인코딩한다(원클릭/김중계명함) */
  function slugUrl(slug) {
    if (!slug) return '';
    if (g.KTS_SHORT && KTS_SHORT.url) return KTS_SHORT.url(slug);
    return location.origin + '/' + String(slug).split('/').map(encodeURIComponent).join('/');
  }
  /* 386번 — 화면에 보이는 주소는 %EC%… 대신 읽을 수 있는 한글로 (링크·QR·복사는 원래 주소 그대로) */
  function prettyUrl(u) {
    var s = String(u || '').replace(/^https?:\/\//, '');
    try { s = decodeURI(s); } catch (e) { }
    return s;
  }
  /* 384번 — 명함 배경 덮개(딥네이비 #0A1725) 두 겹. app.css 의 .bp-veil 과 멈춤점이 같아야 한다
     x: 왼쪽 30%까지는 사진 그대로 → 오른쪽 글 기둥(53.5%~)으로 짙어짐
     y: 위 46%까지는 사진 그대로 → 아래 주소·강점 줄로 짙어짐 */
  var VEIL = [
    { dir: 'x', stops: [[0, 0], [0.30, 0], [0.40, 0.35], [0.50, 0.78], [0.58, 0.92], [1, 0.95]] },
    { dir: 'y', stops: [[0, 0], [0.46, 0], [0.66, 0.45], [0.86, 0.88], [1, 0.96]] }
  ];
  function ago(ts) {
    var d = Math.floor((Date.now() - ts) / 86400000);
    if (d <= 0) return '오늘';
    if (d === 1) return '어제';
    if (d < 7) return d + '일 전';
    var dt = new Date(ts);
    return (dt.getMonth() + 1) + '/' + dt.getDate();
  }
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v) } catch (e) { return d } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) { } }
  };

  var S = { me: LS.get(K.me, null), items: LS.get(K.items, null), plan: LS.get(K.plan, 'free') };
  var saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      /* 349번 — 물건표(/listing/)가 같은 저장소에 새 물건을 담았을 수 있다.
         이 화면이 옛 목록으로 덮어써 그 물건을 지우지 않도록, 저장 직전에 한 번 합친다. */
      try {
        var disk = LS.get(K.items, []) || [];
        var have = {};
        (S.items || []).forEach(function (x) { have[x.id] = 1; });
        /* 649 — 자동매물장에 로그인한 기기는 서버 목록이 원본이라 섞지 않고 따로 맡긴다(owner.js). 못 맡기면 예전처럼 합쳐 잃지 않는다 */
        if (!g.KTS_OWNER || !KTS_OWNER.take(disk)) disk.forEach(function (x) { if (x && x.id && !have[x.id]) S.items.push(x); });
      } catch (e) { }
      LS.set(K.me, S.me); LS.set(K.items, S.items); LS.set(K.plan, S.plan);
      /* 295·297번 — 명함 정보는 공용 프로필에도 적어 매물장·물건표·계약서가 따라 바뀌게 */
      if (S.me && g.KTSProfile) { try { KTSProfile.set(S.me); } catch (e) { } }
      /* 297번 — 짧은 주소가 있으면 QR은 그 주소를 담는다. 302수리C — 이름 주소가 있으면 그것이 먼저 */
      if (S.me) {
        S.me.shortUrl = S.me.slug ? slugUrl(S.me.slug)
          : (S.me.shortNo ? (location.origin + '/' + S.me.shortNo) : (S.me.shortUrl || ''));
      }
    }, 120);
  }

  /* ---------------- 아이콘 ---------------- */
  var IC = {
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6.6 3h2.2l1.6 4-2 1.4a11.5 11.5 0 0 0 5.2 5.2l1.4-2 4 1.6v2.2A2.6 2.6 0 0 1 16.4 18C9.6 17.6 4.4 12.4 4 5.6A2.6 2.6 0 0 1 6.6 3z"/></svg>',
    sms: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5a8 8 0 0 1 8 8 8 8 0 0 1-8 8H4l1.8-3.4A8 8 0 0 1 12 3.5z"/><circle cx="9" cy="11.5" r=".9" fill="currentColor"/><circle cx="12" cy="11.5" r=".9" fill="currentColor"/><circle cx="15" cy="11.5" r=".9" fill="currentColor"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10.5 12 4l8 6.5V20h-5v-6H9v6H4z"/></svg>',
    list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4.5" cy="6" r="1.2" fill="currentColor"/><circle cx="4.5" cy="12" r="1.2" fill="currentColor"/><circle cx="4.5" cy="18" r="1.2" fill="currentColor"/></svg>',
    won: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6l2.8 12L12 8l5.2 10L20 6"/><path d="M6 11h12M6 14h12"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="m12 3.6 2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z"/></svg>',
    starOn: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="m12 3.6 2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3.2l1.9 4.6 4.6 1.9-4.6 1.9L12 16.2l-1.9-4.6L5.5 9.7l4.6-1.9z"/><path d="M18.5 15.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11"/><path d="m8 8 4-4 4 4"/><path d="M5 13v6h14v-6"/></svg>',
    install: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v10"/><path d="m8 10 4 4 4-4"/><path d="M4 18h16"/></svg>',
    map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z"/><path d="M9 4v13.5M15 6.5V20"/></svg>',
    doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M9 12h6M9 16h6"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2.5h-15z"/><path d="M10 21h4"/></svg>',
    pen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L20 8l-4-4L4 16z"/><path d="M14.5 5.5 18.5 9.5"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 6V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h1"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11"/><path d="m7.5 11 4.5 4.5L16.5 11"/><path d="M5 19h14"/></svg>',
    fax: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="9" width="17" height="10.5" rx="2"/><path d="M7 9V4.5h10V9"/><path d="M7 15.5h5"/><circle cx="17" cy="12.6" r=".8" fill="currentColor"/></svg>',
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m3.6 6.6 8.4 6.6 8.4-6.6"/></svg>'
  };

  /* ---------------- 예시 매물 (처음 둘러보기용 · '예시' 표시) ---------------- */
  var DEMO = [
    { kind: '임야', addr: '경기도 가평군 북면 목동리 271', areaM2: 3967, areaP: 1200, price: 380000000,
      tags: ['보전관리', '전원주택지', '경사지'], title: '임야 1,200평 · 북면', days: 1,
      photo: 'img/sample_land.jpg',
      raw: '[한빛부동산] 가평 북면 목동리 271 임야 3,967㎡(1,200평) 매매 3억8천 보전관리 전원주택지 010-2345-6789' },
    { kind: '대지', addr: '경기도 가평군 조종면 신하리 162-9', areaM2: 991, areaP: 300, price: 520000000,
      tags: ['도로접', '평지', '전원주택지'], title: '대지 300평 · 조종면', days: 3,
      photo: 'img/sample_house.jpg',
      raw: '[한빛부동산] 가평 조종면 신하리 162-9 대지 991㎡(300평) 매매 5억2천 도로접 평지 010-2345-6789' },
    /* 사진이 없는 예시 — 지적항공도가 자동으로 붙는 모습을 그대로 보여 준다 */
    { kind: '답', addr: '충남 당진시 석문면 초락도리 204-1', areaM2: 6612, areaP: 2000, price: 400000000,
      tags: ['도로접', '평지', '농지'], title: '답 2,000평 · 석문면', days: 6, photo: '',
      raw: '[한빛부동산] 당진 석문면 초락도리 204-1 답 6,612㎡(2,000평) 매매 4억 도로접 농지 010-2345-6789' }
  ];

  function seedDemo() {
    if (S.items !== null) return;
    S.items = DEMO.map(function (d, i) {
      var it = baseItem({
        kind: d.kind, title: d.title, addr: d.addr, areaM2: d.areaM2, areaP: d.areaP,
        price: d.price, tags: d.tags, phone: '010-2345-6789', raw: d.raw
      });
      it.demo = 1;
      /* 예시도 「별표 켠 매물」로 둔다 — 명함에는 별표만 올라가므로 셋 다 별표 */
      it.starred = true;
      it.photos = d.photo ? [d.photo] : [];
      it.createdAt = Date.now() - d.days * 86400000 - 3600000;
      return it;
    });
    save();
  }

  /* ---------------- 매물 ---------------- */
  function baseItem(p) {
    return {
      id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      createdAt: Date.now(), starred: false, demo: 0,
      kind: p.kind || '', title: p.title || '', addr: p.addr || '',
      areaM2: p.areaM2 || null, areaP: p.areaP || null,
      landM2: p.landM2 || null, buildM2: p.buildM2 || null, floor: p.floor || null,
      price: p.price || null, dealType: p.dealType || '매매',
      deposit: p.deposit || null, monthly: p.monthly || null, loan: p.loan || null,
      lease: p.lease || null, interest: p.interest || null,
      tags: p.tags || [], phone: p.phone || '', raw: p.raw || '', note: '',
      sender: p.sender || '', zone: p.zone || '',
      photos: [], lat: null, lon: null, pnu: '', gb: null, gbSt: 'none'
    };
  }

  var geoQ = {}, fullQ = {};

  /* 지도·지번만 (목록 썸네일용 — 요청을 아끼려고 좌표만 받는다) */
  function ensureGeo(it) {
    if (!it || it.hid || !it.addr || (it.lat && it.lon) || geoQ[it.id] || !g.KTS_GB) return;   /* hid: 번지를 가린 물건 — 동 이름으로 엉뚱한 땅을 찾지 않게 */
    geoQ[it.id] = 1;
    g.KTS_GB.geo(it.addr).then(function (r) {
      delete geoQ[it.id];
      if (r.st === 'OK') {
        it.lat = r.lat; it.lon = r.lon; it.geoSt = 'ok';
        if (r.pnu) it.pnu = r.pnu;
        if (r.jibun && !it.jibun) it.jibun = String(r.jibun).replace(/[^0-9-]/g, '');
      } else it.geoSt = r.st;
      save(); render();
    }).catch(function () { delete geoQ[it.id]; it.geoSt = 'err'; render(); });
  }

  /* 4대 공부까지 — 캐시·상태·한 번만 조회는 공통 모듈(shared/parcel-info.js)이 맡는다 */
  var fullTried = {};
  function ensureFull(it) {
    if (!it) return Promise.resolve(null);
    if (it.gb && it.gb.st === 'OK') { it.gbSt = 'ok'; return Promise.resolve(it.gb); }
    if (!it.addr) { it.gbSt = 'noaddr'; return Promise.resolve({ st: 'NOADDR' }); }
    if (fullQ[it.id]) return fullQ[it.id];
    if (fullTried[it.id]) return Promise.resolve(it.gb || null);
    fullTried[it.id] = 1;
    it.gbSt = 'loading';
    render();
    var job = g.KTS_PARCEL ? KTS_PARCEL.ensure(it) : Promise.resolve({ st: 'ENGINE' });
    fullQ[it.id] = job;
    return job.then(function (r) {
      delete fullQ[it.id];
      if (r && r.st !== 'OK') it.gbSt = (r.st === 'NOT_FOUND') ? 'notfound' : (r.st === 'NOADDR' ? 'noaddr' : 'err');
      save(); render();
      return r;
    }, function () {
      delete fullQ[it.id]; it.gbSt = 'err'; save(); render();
    });
  }

  function mapOf(it, w, h) {
    if (it.lat && it.lon && g.KTS_GB) return g.KTS_GB.mapUrl(it.lat, it.lon, w || 800, h || 520, 16);
    return '';
  }
  function thumb(it) {
    if (it.photos && it.photos.length) return '<img src="' + it.photos[0] + '" alt="">';
    var m = mapOf(it, 420, 300);
    if (m) return '<img src="' + m + '" alt="지적항공도" loading="lazy">';
    return '<span class="ph">' + esc((it.kind || '매물').slice(0, 2)) + '</span>';
  }

  function pyPrice(it) {
    if (!it.price || !it.areaP) return null;
    return Math.round(it.price / it.areaP);
  }

  /* ---------------- 라우터 ---------------- */
  var route = { name: 'card', id: null }, lastKey = '', editing = null;
  function go(h) { if (location.hash === h) render(); else location.hash = h; }

  function parseHash() {
    var h = (location.hash || '#/card').replace(/^#\/?/, '');
    var p = h.split('/');
    if (p[0] === 'item' && p[1]) return { name: 'detail', id: p[1] };
    if (p[0] === 'g') return { name: 'guest', id: null, code: p[1] || '' };
    if (['card', 'list', 'new', 'price', 'setup'].indexOf(p[0]) >= 0) return { name: p[0], id: null };
    return { name: 'card', id: null };
  }

  function render() {
    route = parseHash();
    $$('.view').forEach(function (v) { v.classList.remove('on') });
    var v = $('#v-' + (route.name === 'guest' ? 'card' : route.name));
    if (v) v.classList.add('on');

    if (route.name === 'card') viewCard();
    else if (route.name === 'guest') viewGuest();
    else if (route.name === 'list') viewList();
    else if (route.name === 'new') viewNew();
    else if (route.name === 'detail') viewDetail(route.id);
    else if (route.name === 'price') viewPrice();
    else if (route.name === 'setup') viewSetup();

    /* 손님 화면에서는 주인용 탭·도구를 전부 감춘다(265번) */
    document.body.classList.toggle('guestmode', route.name === 'guest');

    $$('#bnav a').forEach(function (a) {
      var t = a.getAttribute('data-t');
      a.classList.toggle('on', t === route.name || (t === 'list' && route.name === 'detail'));
    });
    var key = route.name + ':' + (route.id || '');
    if (key !== lastKey) { window.scrollTo(0, 0); lastKey = key; }
    updateBadge();
  }

  /* ---------------- ① 명함 ---------------- */
  var installPrompt = null, installed = false;

  /* 265번 — 실물 명함 서열: 상호가 가장 크게, 그 아래 「직책 + 이름」, 팩스·이메일·주소까지 */
  function splitOrg(me) {
    var org = String(me.org || '').trim();
    var title = String(me.title || '').trim();
    if (!title && org.indexOf(' · ') > 0) {
      var p = org.split(' · ');
      title = p.pop(); org = p.join(' · ');
    }
    return { org: org, title: title };
  }
  /* 309번 3차 · 333번 — 전자명함은 무조건 **가로형**(일반 명함 90:50 비율).
     ① 오른쪽 15~20%에 아담한 사진이 딥네이비로 스르륵 페이드(경계선 없음)
     ② 사진이 없는 사람에게는 세련된 건물 그림을 기본으로
     ③ 명함 안 QR(바코드) 없음
     ④ 명함 종이 바로 아래에 ★ 대표 매물 썸네일이 붙는다 */
  var DEFAULT_PHOTO = 'img/bldg.jpg';
  function starRow(items, guest) {
    if (!items || !items.length) return '';
    var h = '<div class="biz-star">';
    h += '<div class="bs-h"><b><i>★</i> 보내 드리는 물건</b><a class="bs-more" href="' + (guest ? '#/list' : '#/list') + '">' + items.length + '건 →</a></div>';
    h += '<div class="bs-row">';
    items.slice(0, 3).forEach(function (it) {
      var price = (it.dealType !== '매매' && it.deposit) ? '보증 ' + money(it.deposit) : money(it.residual || it.price);
      var line1 = regionOf(it) + (it.areaP ? ' ' + num(it.areaP) + '평' : (it.areaM2 ? ' ' + num(it.areaM2) + '㎡' : ''));
      h += '<a class="bs-c" href="' + (guest ? '#/list' : posterUrl(it.id)) + '"' + (guest ? '' : ' target="_blank" rel="noopener"') + '>'
        + '<span class="bs-th">' + thumb(it) + (it.demo ? '<i class="dm">예시</i>' : '') + '</span>'
        + '<b>' + esc(line1) + '</b><em>' + esc(price) + '</em></a>';
    });
    h += '</div></div>';
    return h;
  }

  function cardHtml(me, guest, stars) {
    var o = splitOrg(me);
    var tel = (me.phone || '').replace(/[^0-9+]/g, '');
    var pic = me.photo || DEFAULT_PHOTO;
    var h = '<div class="biz' + (guest ? ' guest' : '') + '">';

    /* 명함 종이 — 주인·손님·PNG 같은 구도(357·358): 전체 덮개 + 좌상단 6분의2 창 */
    if (g.KTS_GUEST && g.KTS_GUEST.paper) h += g.KTS_GUEST.paper(me);
    else h += '<div class="biz-paper"></div>';

    /* 명함 종이 하단 — ★ 대표 매물 썸네일 */
    h += starRow(stars, guest);
    if (me.intro) h += '<p class="biz-intro">' + esc(me.intro) + '</p>';

    /* 265번 — 주인과 손님 화면 완전 분리 */
    h += '<div class="biz-acts">';
    if (guest) {
      h += '<button class="pact save" id="btnSaveCard" type="button">' + IC.down + '<span>저장하기</span></button>';
      if (!isInstalledNow()) h += '<button class="pact inst" id="btnInstall" type="button">' + IC.install + '<span>바로가기</span></button>';
      h += '<a class="pact tel" href="tel:' + esc(tel) + '">' + IC.phone + '<span>전화</span></a>';
      h += '<a class="pact kakao" href="#" id="btnKakao">' + IC.chat + '<span>카톡</span></a>';
    } else {
      /* 359번 — 네 단추는 아이콘 없이 글자만. 글씨가 단추 정중앙에 앉는다 */
      h += '<button class="pact out" id="btnShare" type="button"><span>내보내기</span></button>';
      h += '<button class="pact img" id="btnImg" type="button"><span>이미지 저장</span></button>';
      h += '<button class="pact edit" id="btnEdit" type="button"><span>고치기</span></button>';
      h += '<button class="pact inbox" id="btnInbox" type="button"><span>문의</span>' + (unreadCount() ? '<i class="cnt">' + unreadCount() + '</i>' : '') + '</button>';
    }
    h += '</div>';
    h += '</div></div>';
    return h;
  }

  function viewCard() {
    if (!S.me) { go('#/setup'); return; }
    var me = S.me;
    var starred = S.items.filter(function (x) { return x.starred })
      .sort(function (a, b) { return b.createdAt - a.createdAt });
    var list = starred.slice(0, 3);

    var h = cardHtml(me, false, list);

    /* 명함 아래 — 평소에는 한 줄만, 나머지는 눌렀을 때 */
    h += '<div class="biz-tools"><span class="wm">KTS <i>전자명함</i></span>'
      + '<a class="tl" href="' + esc(posterUrl(list[0] && list[0].id)) + '">물건표</a>'
      + '<a class="tl" href="#/list">매물장 <i>' + S.items.length + '</i></a></div>';

    if (!list.length) {
      h += '<a class="star-empty" href="#/list"><b>★</b><span>매물장에서 별표를 켜면<br>명함 하단에 손님에게 먼저 보입니다</span></a>';
    }

    h += '<a class="wide slim" href="#/list"><b>매물 전체 보기</b><span>' + S.items.length + '건 →</span></a>';
    h += '<p class="tiny">문자 → 매물장 → 전자명함 · KTS 원클릭</p>';

    $('#v-card').innerHTML = h;

    $('#btnInbox').addEventListener('click', openInbox);
    $('#btnShare').addEventListener('click', shareCard);
    $('#btnImg').addEventListener('click', function () {
      /* 345번 — 폰에서는 「공유창에 사진 한 장」이 가장 확실하다(안드로이드 저장 막힘 우회) */
      pngMode = (isMobileUA && navigator.canShare) ? 'share' : 'download';
      saveCardImage();
    });
    $('#btnEdit').addEventListener('click', function () { go('#/setup'); });
    var bk = $('#btnKakao');
    if (bk) bk.addEventListener('click', function (e) { e.preventDefault(); openKakao(); });

    LS.set(K.seen, Date.now());
    updateBadge();
    list.forEach(function (it) {
      ensureGeo(it);
      /* 명함의 물건표·★ 매물이 바로 4대 공부를 달고 열리게 미리 받아 둔다 */
      if (!it.gb && it.addr && !it.demo && g.KTS_PARCEL && !cardPre[it.id]) {
        cardPre[it.id] = 1;
        KTS_PARCEL.ensure(it).then(function () { save(); });
      }
    });
  }

  /* ---------------- 손님 화면 (265·281·298번) — 그림은 guest.js 한 곳에서 ---------------- */
  function guestPayload() {
    var me = S.me || {};
    var items = S.items.filter(function (x) { return x.starred })
      .sort(function (a, b) { return b.createdAt - a.createdAt });
    return {
      v: 3, at: Date.now(), n: me.slug || me.shortNo || 0,
      me: {
        org: me.org || '', title: me.title || '', name: me.name || '', phone: me.phone || '',
        fax: me.fax || '', email: me.email || '', bizAddr: me.bizAddr || '', kakao: me.kakao || '',
        field: me.field || '', strength: me.strength || '', intro: me.intro || '',
        photo: me.photo || '', stamp: me.stamp || 'circle', style: me.style || 'seal',
        qrKind: me.qrKind || 'url', shortNo: me.shortNo || 0, slug: me.slug || '',
        shortUrl: me.slug ? slugUrl(me.slug) : (me.shortUrl || '')
      },
      items: items.map(function (it) { return slimForGuest(it); })
    };
  }
  function slimForGuest(it) {
    return {
      id: it.id, title: it.title, addr: it.addr, kind: it.kind,
      areaM2: it.areaM2, areaP: it.areaP, price: it.price, dealType: it.dealType,
      deposit: it.deposit, monthly: it.monthly, residual: it.residual, loan: it.loan,
      exchange: it.exchange, appraisal: it.appraisal, tags: it.tags || [], demo: it.demo ? 1 : 0,
      lat: it.lat, lon: it.lon, photos: (it.photos || []).slice(0, 1)
    };
  }
  function sharePayload() {
    var me = S.me || {};
    var top = S.items.filter(function (x) { return x.starred }).sort(function (a, b) { return b.createdAt - a.createdAt })[0];
    var o = splitOrg(me);
    return {
      v: 1,
      o: o.org, t: o.title, n: me.name || '', p: me.phone || '', f: me.fax || '',
      e: me.email || '', a: me.bizAddr || '', k: me.kakao || '',
      fd: me.field || '', st: me.strength || '', it: me.intro || '',
      q: top ? { i: top.id, t: top.title || '', a: top.addr || '', p: top.price || 0, r: top.residual || 0, k: top.kind || '', ap: top.areaP || 0 } : null,
      pm: top ? posterModelCode(top) : ''
    };
  }
  function guestLink() {
    var code = g.KTS_BRIEF ? KTS_BRIEF.enc(guestPayload()) : '';
    return location.origin + location.pathname + '#/g/' + code;
  }

  /* 예전 손님 링크(v1)도 그대로 열리게 — 새 그림으로 옮겨 담는다 */
  function upgradePayload(p) {
    if (!p) return null;
    if (p.me) {
      p.items = p.items || [];
      return p;
    }
    var me = {
      org: p.o || '', title: p.t || '', name: p.n || '', phone: p.p || '', fax: p.f || '',
      email: p.e || '', bizAddr: p.a || '', kakao: p.k || '', field: p.fd || '',
      strength: p.st || '', intro: p.it || '', stamp: p.sm || 'circle', style: 'seal'
    };
    var items = [];
    if (p.q && p.q.i) {
      items.push({ id: p.q.i, title: p.q.t || '', addr: p.q.a || '', kind: p.q.k || '', areaP: p.q.ap || 0, price: p.q.p || 0, residual: p.q.r || 0, photos: [] });
    }
    return { v: 3, me: me, items: items, n: 0 };
  }

  function viewGuest() {
    var code = (location.hash.split('/')[2] || '');
    var p = g.KTS_BRIEF ? KTS_BRIEF.dec(code) : null;
    p = p ? upgradePayload(p) : null;
    if (!p) {
      $('#v-card').innerHTML = '<div class="empty">명함 주소가 올바르지 않습니다.<br>보내 주신 링크를 다시 눌러 주세요.</div>';
      return;
    }
    if (!g.KTS_GUEST) {
      $('#v-card').innerHTML = '<div class="empty">명함을 불러오지 못했습니다.<br>잠시 뒤 다시 열어 주세요.</div>';
      return;
    }
    var h = KTS_GUEST.card(p, { posterBase: p.n ? (location.origin + '/listing/poster.html?p=' + p.n) : '' });
    $('#v-card').innerHTML = h;
    KTS_GUEST.bind($('#v-card'), p, {});
  }
  function saveGuestContact(me) {
    var o = splitOrg(me);
    var v = function (s) { return String(s || '').replace(/\\/g, '\\\\').replace(/,/g, '\\,').replace(/;/g, '\\;').replace(/\r?\n/g, '\\n') };
    var lines = ['BEGIN:VCARD', 'VERSION:3.0', 'N:' + v(me.name) + ';;;;', 'FN:' + v(o.title ? o.title + ' ' + me.name : me.name),
      'ORG:' + v(o.org), 'TITLE:' + v(o.title), 'TEL;TYPE=CELL:' + v(me.phone)];
    if (me.fax) lines.push('TEL;TYPE=FAX:' + v(me.fax));
    if (me.email) lines.push('EMAIL:' + v(me.email));
    if (me.bizAddr) lines.push('ADR;TYPE=WORK:;;' + v(me.bizAddr) + ';;;;');
    lines.push('NOTE:' + v([me.field, me.strength].filter(Boolean).join(' · ')), 'END:VCARD');
    try {
      var blob = new Blob([lines.join('\r\n')], { type: 'text/vcard;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = (me.name || 'KTS') + '.vcf';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { try { URL.revokeObjectURL(url) } catch (e) { } }, 8000);
      toast('연락처를 저장했습니다 — 폰 주소록에 「' + (me.name || 'KTS') + '」이 생깁니다', 3400);
    } catch (e) { toast('이 기기에서는 저장이 어렵습니다 — 번호를 길게 눌러 저장해 주세요'); }
  }
  function openKakaoOf(me) {
    me = me || S.me || {};
    var k = KTS_PARSE ? KTS_PARSE.normUrl(me.kakao) : me.kakao;
    if (k && /^https?:/.test(k)) { window.open(k, '_blank'); return; }
    if (k) {
      if (navigator.clipboard) navigator.clipboard.writeText(k).then(function () { toast('카톡 ID 「' + k + '」 복사 — 카톡에서 붙여넣으세요'); });
      else toast('카톡 ID: ' + k);
      return;
    }
    toast('카톡 ID나 오픈채팅 주소가 아직 없습니다');
  }

  /* ---------------- 직인 도장 QR (250번) ---------------- */
  function sealShape() {
    var s = (S.me && S.me.stamp) || 'circle';
    return (s === 'square' || s === 'oval') ? s : 'circle';
  }
  function sealOpts(extra) {
    var me = S.me || {};
    var o = { shape: sealShape(), name: me.name || '', me: me,
              style: (me.style === 'gov' || me.style === 'photo') ? me.style : 'plain',
              photo: me.photo || '',
              code: me.slug ? String(me.slug) : (me.shortNo ? String(me.shortNo) : ''),
              value: (g.KTS && KTS.Seal) ? KTS.Seal.payload(me) : '' };
    if (extra) for (var k in extra) o[k] = extra[k];
    return o;
  }
  function paintSeal(cv, size) {
    if (!cv || !g.KTS || !KTS.Seal) return;
    /* 304번 — 명함 위 QR은 테두리·도장 없이 깔끔하게(plain), 크기는 칸에 맞춘다 */
    try {
      KTS.Seal.paint(cv, size, sealOpts({ style: 'plain' }));
      cv.style.width = '100%';
      cv.style.height = '100%';
    } catch (e) { }
  }
  function openSeal() {
    var box = $('#sealBox'); if (!box) return;
    var stage = $('#sealStage');
    var w = Math.min(360, Math.max(220, Math.round((window.innerWidth || 390) * 0.66)));
    stage.innerHTML = '';
    var cv = document.createElement('canvas');
    stage.appendChild(cv);
    /* 명함 QR은 도장 없는 깔끔 QR — 관공서형·사진형을 골랐으면 그 격으로 크게 보여 준다 */
    var st = (S.me && (S.me.style === 'gov' || S.me.style === 'photo')) ? S.me.style : 'plain';
    try { KTS.Seal.paint(cv, w, sealOpts({ style: st })) } catch (e) { stage.innerHTML = '<p class="tiny">QR을 만들지 못했습니다.</p>' }
    var sh = $('#sealShape');
    if (sh) sh.style.display = 'none';
    box.hidden = false;
  }
  function closeSeal() { var b = $('#sealBox'); if (b) b.hidden = true; }
  function cycleSealShape() {
    var order = ['circle', 'square', 'oval'];
    var i = order.indexOf(sealShape());
    S.me.stamp = order[(i + 1) % 3];
    save();
    openSeal();
    if ($('#sealCv')) paintSeal($('#sealCv'), 92);
    toast('직인 모양 — ' + ({ circle: '원형', square: '사각', oval: '타원' })[S.me.stamp]);
  }
  function saveSealImage() {
    try {
      var url = KTS.Seal.dataUrl(1000, sealOpts());
      if (!url) { toast('QR 이미지를 만들지 못했습니다'); return; }
      var a = document.createElement('a');
      a.href = url;
      a.download = (S.me && S.me.name ? S.me.name : 'KTS') + '_직인QR.png';
      document.body.appendChild(a); a.click(); a.remove();
      toast('직인 QR을 저장했습니다 — 인쇄물·포스터에 붙이세요', 3200);
    } catch (e) { toast('이 기기에서는 저장이 어렵습니다'); }
  }
  function isInstalledNow() {
    if (installed) return true;
    if (LS.get(K.inst, 0)) return true;
    try {
      if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true;
      if (window.matchMedia && window.matchMedia('(display-mode: fullscreen)').matches) return true;
      if (navigator.standalone) return true;
    } catch (e) { }
    return false;
  }

  /* 명함 위 작은 물건 카드 — 썸네일 아래는 「지역/평수」·「가격」 두 줄만, 굵고 크게 */
  function regionOf(it) {
    var parts = String(it.addr || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
    for (var i = parts.length - 1; i >= 0; i--) {
      if (/[읍면동]$/.test(parts[i]) && !/^\d/.test(parts[i])) return parts[i];
    }
    for (var j = 0; j < parts.length; j++) {
      if (/[시군구]$/.test(parts[j]) && parts[j].length > 1) return parts[j];
    }
    return it.kind || '지역';
  }

  function gcard(it) {
    var price = (it.dealType !== '매매' && it.deposit) ? '보증 ' + money(it.deposit) : money(it.price);
    var line1 = regionOf(it) + (it.areaP ? ' ' + num(it.areaP) + '평'
      : (it.areaM2 ? ' ' + num(it.areaM2) + '㎡' : ''));
    return '<a class="gcard" href="#/item/' + it.id + '">'
      + '<div class="gth">' + thumb(it) + (it.demo ? '<i class="dm">예시</i>' : '') + '</div>'
      + '<b class="gc1">' + esc(line1) + '</b>'
      + '<span class="gc2">' + esc(price) + '</span>'
      + '</a>';
  }

  function posterUrl(id, guest) {
    if (!id) return '../listing/poster.html';
    return '../listing/poster.html?item=' + encodeURIComponent(id) + (guest ? '&g=1' : '');
  }
  function posterModelCode(it) {
    if (!it || !g.KTS_BRIEF) return '';
    try {
      var m = KTS_BRIEF.build(it, S.me);
      m.photos = [];                       /* 손님 링크에는 사진을 싣지 않는다(주소가 길어진다) */
      m.edit = false;
      return KTS_BRIEF.enc(m);
    } catch (e) { return '' }
  }

  /* ---------------- [내보내기] — ① 이미지 ② 짧은 주소 (2026-11-28) ---------------- */
  function shareCard() { openExport(); }

  /* 손님 링크·QR이 함께 쓰는 밑주소 — 이름 주소가 있으면 그것, 없으면 번호 */
  function shortBase() {
    var me = S.me || {};
    if (me.slug) return slugUrl(me.slug);
    if (me.shortNo) return location.origin + '/' + me.shortNo;
    return '';
  }

  function openExport() {
    var me = S.me || {};
    var starred = S.items.filter(function (x) { return x.starred });
    var nowAddr = shortBase() ? prettyUrl(shortBase()) : '';
    var box = document.createElement('div');
    box.className = 'exwrap';
    box.innerHTML = '<div class="exbox" role="dialog" aria-label="내보내기">'
      + '<div class="ex-h"><b>내보내기</b><button type="button" class="x" data-ex="close" aria-label="닫기">✕</button></div>'
      + '<p class="ex-sub">손님에게 보낼 방법을 고르세요. 둘 다 됩니다.</p>'
      + '<button type="button" class="exo img" data-ex="png"><i>' + IC.down + '</i><span><b>① 명함 이미지로 보내기</b><em>카톡·문자에 사진 한 장으로 바로</em></span></button>'
      + '<button type="button" class="exo short" data-ex="short"><i>' + IC.copy + '</i><span><b>② 짧은 주소 만들기</b><em>' + (nowAddr ? esc(nowAddr) + ' — 다시 만들면 같은 주소로 갱신' : 'autooneclick.com/1 처럼 1번부터 차례로') + '</em></span></button>'
      + '<div class="ex-slug">'
      + '  <div class="ex-slug-h"><b>내 이름으로 주소 정하기</b><span>폴더/이름</span></div>'
      + '  <div class="ex-slug-in">'
      + '    <span class="host">autooneclick.com/<b>원클릭</b>/</span>'
      + '    <input id="exSlug" type="text" inputmode="text" maxlength="20" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="김중계명함" value="' + esc(slugName(me)) + '">'
      + '    <button type="button" class="btn sm" data-ex="slug">이 주소로</button>'
      + '  </div>'
      + '  <p class="ex-slug-note" id="exSlugNote">autooneclick.com/원클릭/' + esc(slugName(me) || '김중계명함') + ' — 숫자는 붙지 않습니다</p>'
      + '</div>'
      + '<div class="ex-out" id="exOut" hidden></div>'
      + '<p class="ex-note">짧은 주소에는 지금 켜 둔 별표 매물 ' + starred.length + '건이 함께 담깁니다.</p>'
      + '</div>';
    document.body.appendChild(box);
    function close() { box.remove(); }
    box.addEventListener('click', function (e) { if (e.target === box || e.target.closest('[data-ex="close"]')) close(); });
    box.querySelector('[data-ex="png"]').addEventListener('click', function () { pngMode = 'share'; close(); saveCardImage(); });
    box.querySelector('[data-ex="short"]').addEventListener('click', function () { makeShort(box); });
    box.querySelector('[data-ex="slug"]').addEventListener('click', function () {
      var el = box.querySelector('#exSlug');
      makeShort(box, el ? el.value : '');
    });
    var sg = box.querySelector('#exSlug');
    if (sg) {
      sg.addEventListener('input', function () {
        var note = box.querySelector('#exSlugNote');
        if (!note || !g.KTS_SHORT) return;
        var s = KTS_SHORT.slugify(sg.value), why = s ? KTS_SHORT.slugProblem(s) : '';
        var full = (s && s.indexOf('/') < 0) ? ('원클릭/' + s) : s;
        note.textContent = s ? (why ? KTS_SHORT.slugMsg(why) : 'autooneclick.com/' + full + ' 로 열립니다')
          : '이름을 넣으면 autooneclick.com/원클릭/이름 으로 열립니다';
        note.className = 'ex-slug-note' + (why ? ' bad' : (s ? ' good' : ''));
      });
      sg.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); makeShort(box, sg.value); } });
    }
  }

  /* 이름 주소의 「이름」 칸 — 이미 정한 주소가 있으면 그 이름, 없으면 「이름+명함」 */
  function slugName(me) {
    me = me || {};
    var cur = String(me.slug || '').split('/').filter(Boolean);
    if (cur.length) return cur[cur.length - 1];
    return me.name ? (me.name + '명함') : '';
  }
  function makeShort(box, slugRaw) {
    if (!g.KTS_SHORT) { toast('잠시 후 다시 시도해 주세요'); return; }
    /* 이름 주소를 넣었으면 그 이름으로, 안 넣었으면 지금 주소(번호)로 */
    var want = '';
    if (slugRaw != null) {
      var nm = KTS_SHORT.slugify(slugRaw);
      /* 이름만 넣으면 「원클릭/이름」 폴더 주소로 — 주소에 「/」를 직접 넣으면 그 두 칸 그대로 */
      if (nm && nm.indexOf('/') < 0) nm = '원클릭/' + nm;
      want = nm;
    }
    if (want) {
      var why = KTS_SHORT.slugProblem(want);
      if (why) {
        var nn = box.querySelector('#exSlugNote');
        if (nn) { nn.textContent = KTS_SHORT.slugMsg(why); nn.className = 'ex-slug-note bad'; }
        toast(KTS_SHORT.slugMsg(why));
        return;
      }
    }
    var out = box.querySelector('#exOut');
    var btn = box.querySelector('[data-ex="short"]');
    btn.disabled = true;
    out.hidden = false;
    out.innerHTML = '<p class="ex-wait"><i></i>' + (want ? '「' + esc(want) + '」 주소를 만드는 중입니다' : '짧은 주소를 만드는 중입니다') + '</p>';
    var starred = S.items.filter(function (x) { return x.starred });
    KTS_SHORT.publish(S.me, starred, want ? { slug: want } : null).then(function (r) {
      btn.disabled = false;
      if (!r || !r.ok) {
        out.innerHTML = '<p class="ex-err">주소를 만들지 못했습니다' + (r && r.msg ? ' — ' + esc(r.msg) : '') + '.</p>'
          + '<button type="button" class="btn sm" data-ex="long">긴 주소로 보내기</button>';
        var lb = out.querySelector('[data-ex="long"]');
        if (lb) lb.addEventListener('click', function () { longShare(); });
        return;
      }
      if (r.slug) { S.me.slug = r.slug; } else { S.me.shortNo = r.n; S.me.slug = ''; }
      S.me.shortUrl = r.url; save();
      if ($('#sealCv')) paintSeal($('#sealCv'), 92);
      var text = (S.me.name || '') + (S.me.org ? ' · ' + S.me.org : '') + ' 전자명함\n' + r.url;
      out.innerHTML = '<div class="ex-done"><span>' + (r.slug ? '내 이름 주소' : '짧은 주소') + '</span><b>' + esc(prettyUrl(r.url)) + '</b></div>'
        + '<div class="ex-row"><button type="button" class="btn sm main" data-ex="copy">주소 복사</button>'
        + '<button type="button" class="btn sm" data-ex="send">카톡·문자로 보내기</button>'
        + '<button type="button" class="btn sm ghost" data-ex="long">긴 주소</button></div>';
      out.querySelector('[data-ex="copy"]').addEventListener('click', function () {
        if (navigator.clipboard) navigator.clipboard.writeText(r.url).then(function () { toast('짧은 주소를 복사했습니다 — ' + prettyUrl(r.url)); });
        else toast(prettyUrl(r.url));
      });
      out.querySelector('[data-ex="send"]').addEventListener('click', function () {
        if (shareOnce((S.me.name || 'KTS') + ' 전자명함', text, r.url)) return;
        if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast('복사했습니다 — 카톡에 붙여넣으세요'); });
      });
      out.querySelector('[data-ex="long"]').addEventListener('click', longShare);
    });
  }

  /* 321번 — 카톡·문자로 보낼 때 주소가 두 줄로 찍히던 것.
     안드로이드는 {text, url}을 함께 넘기면 「본문\n주소」로 붙여 준다. 그래서 본문에 이미
     주소가 있으면 url 칸을 비우고, 없으면 본문 끝에 한 번만 붙인다 — 주소는 언제나 1줄. */
  function shareOnce(title, body, url) {
    if (!navigator.share) return false;
    var t = String(body == null ? '' : body).replace(/\s+$/, '');
    var u = String(url || '');
    if (u && t.indexOf(u) < 0) t = t ? t + '\n' + u : u;
    try { navigator.share({ title: title || 'KTS 전자명함', text: t }).catch(function () { }); }
    catch (e) { return false; }
    return true;
  }

  function longShare() {
    var me = S.me || {};
    var url = guestLink();
    var text = (me.name || '') + (me.org ? ' · ' + me.org : '') + ' 전자명함';
    if (shareOnce((me.name || 'KTS') + ' 전자명함', text, url)) return;
    if (navigator.clipboard) navigator.clipboard.writeText(text + '\n' + url).then(function () { toast('손님용 명함 주소를 복사했습니다'); });
    else toast(url);
  }

  function openKakao() {
    var me = S.me || {};
    var k = g.KTS_PARSE ? KTS_PARSE.normUrl(me.kakao) : me.kakao;
    if (k && /^https?:/.test(k)) { window.open(k, '_blank'); return; }
    if (k) {
      if (navigator.clipboard) navigator.clipboard.writeText(k).then(function () { toast('카톡 ID 「' + k + '」 복사 — 카톡에서 붙여넣으세요'); });
      else toast('카톡 ID: ' + k);
      return;
    }
    toast('명함 고치기에서 카톡 ID나 오픈채팅 주소를 넣어 두세요');
  }

  /* ---------------- 카톡 인앱 → 크롬 탈출 (intent://) ---------------- */
  function chromeIntentUrl() {
    var host = location.host || 'autooneclick.com';
    /* 해시(#/card)를 intent 경로에 붙이면 안드로이드가 Intent; 를 못 찾는다 — 경로만 넣고
       뒤로 돌아갈 곳(browser_fallback_url)에만 해시를 살려 넣는다. */
    var path = location.pathname || '/bizcard/';
    return 'intent://' + host + path + '#Intent;scheme=https;package=com.android.chrome;'
      + 'S.browser_fallback_url=' + encodeURIComponent(location.origin + path + (location.hash || '')) + ';end';
  }
  function openChrome() { location.href = chromeIntentUrl(); }

  /* ---------------- 명함 1장 → PNG (Canvas) ---------------- */
  function rr(x, px, py, w, h, r) {
    x.beginPath();
    x.moveTo(px + r, py);
    x.lineTo(px + w - r, py); x.quadraticCurveTo(px + w, py, px + w, py + r);
    x.lineTo(px + w, py + h - r); x.quadraticCurveTo(px + w, py + h, px + w - r, py + h);
    x.lineTo(px + r, py + h); x.quadraticCurveTo(px, py + h, px, py + h - r);
    x.lineTo(px, py + r); x.quadraticCurveTo(px, py, px + r, py);
    x.closePath();
  }

  var pngMode = 'download';
  /* 309번 — 명함 이미지 한 장. 사진이 카드 절반 이상을 차지하고 좌·하단이 딥네이비로
     페이드되는 화면 명함과 같은 그림. QR 띠는 없다. */
  function saveCardImage() {
    var me = S.me || {};
    /* 카톡 인앱에서는 내려받기가 막힌다 — 크롬으로 탈출해서 저장 */
    if (isKakao && !isIOS) {
      toast('카톡 안에서는 저장이 막힙니다 — 크롬에서 저장합니다', 2400);
      setTimeout(openChrome, 700);
      return;
    }
    var W = 1080, PAD = 64, HERO = Math.round(W * 0.96), PADR = W - PAD;
    var c = document.createElement('canvas');
    var x = c.getContext('2d');
    if (!x) { toast('이 기기에서는 이미지 저장이 어렵습니다'); return; }

    function font(size, weight) {
      return (weight || 700) + ' ' + Math.round(size) + 'px "Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR","Noto Sans CJK KR",sans-serif';
    }
    function text(str) { return String(str == null ? '' : str); }
    function measure(t, ft) { x.font = ft; return x.measureText(text(t)).width; }
    function wrap(t, wx, wy, maxW, lh, maxLines) {
      var words = text(t).split(/\s+/).filter(Boolean), line = '', n = 0;
      for (var i = 0; i < words.length; i++) {
        var cand = line ? line + ' ' + words[i] : words[i];
        if (x.measureText(cand).width > maxW && line) {
          x.fillText(line, wx, wy + n * lh); n++; line = words[i];
          if (n >= maxLines) return n;
        } else line = cand;
      }
      if (line && n < maxLines) { x.fillText(line, wx, wy + n * lh); n++; }
      return n;
    }

    function cover(x, img, dx, dy, dw, dh) {
      if (!img || !img.width) return false;
      var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
      var s = Math.max(dw / iw, dh / ih);
      var w = iw * s, h = ih * s;
      x.drawImage(img, dx + (dw - w) / 2, dy + (dh - h) / 2, w, h);
      return true;
    }

    function exportPng() {
      /* 336번 — 안드로이드 폰·모바일 브라우저에서 저장이 막히지 않게 3단계로 내려간다.
         ① toBlob → ② toDataURL → ③ 화면에 이미지를 띄우고 길게 눌러 저장 */
      var done = function (b) {
        if (!b) { fallbackDataUrl(); return; }
        var fname = text(me.name || '전자명함').replace(/[\\/:*?"<>|]/g, '') + '_명함.png';
        var mode = pngMode; pngMode = 'download';
        /* ① 바로 보내기 — 폰 공유창에 사진 한 장으로 */
        if (mode === 'share' && navigator.canShare) {
          try {
            var file = new File([b], fname, { type: 'image/png' });
            if (navigator.canShare({ files: [file] })) {
              navigator.share({ files: [file], title: (me.name || 'KTS') + ' 전자명함', text: (me.name || '') + (me.org ? ' · ' + me.org : '') + ' 명함' })
                .catch(function () { downloadPng(b, fname); });
              toast('공유창에서 카톡·문자를 고르세요', 3000);
              return;
            }
          } catch (e) { }
        }
        downloadPng(b, fname);
      };
      try {
        if (c.toBlob) {
          c.toBlob(function (b) { if (b) done(b); else fallbackDataUrl(); }, 'image/png');
          return;
        }
      } catch (e) { }
      fallbackDataUrl();
    }
    function fallbackDataUrl() {
      var url = '';
      try { url = c.toDataURL('image/png'); } catch (e) { url = ''; }
      if (!url || url.length < 64) { toast('이미지를 만들지 못했습니다 — 사진을 한 장 빼고 다시 해 보세요', 3200); return; }
      var b = dataUrlToBlob(url);
      if (b) { downloadPng(b, text(me.name || '전자명함').replace(/[\\/:*?"<>|]/g, '') + '_명함.png'); return; }
      openPngWindow(url);
    }
    function dataUrlToBlob(u) {
      try {
        var p = u.split(','), bin = atob(p[1]), arr = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        return new Blob([arr], { type: 'image/png' });
      } catch (e) { return null; }
    }
    /* 링크 내려받기가 막힌 브라우저(카톡 인앱·구형 웹뷰) — 이미지를 새 창에 띄우고 길게 눌러 저장 */
    function openPngWindow(url) {
      var w = window.open('', '_blank');
      if (!w) { toast('이 기기에서는 새 창이 막혔습니다 — 크롬에서 열어 저장해 주세요', 3600); return; }
      try {
        w.document.write('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">'
          + '<title>' + esc(me.name || '전자명함') + ' 명함</title>'
          + '<body style="margin:0;background:#0b132b;text-align:center;font-family:sans-serif">'
          + '<p style="color:#ffd7a4;font-size:14px;padding:10px 12px;margin:0">이미지를 길게 눌러 「이미지 저장」을 고르세요</p>'
          + '<img src="' + url + '" style="width:100%;max-width:1080px;display:block;margin:0 auto"></body>');
        w.document.close();
      } catch (e) { toast('새 창에 이미지를 띄우지 못했습니다'); }
    }
    function downloadPng(b, fname) {
      var url = URL.createObjectURL(b);
      var a = document.createElement('a');
      var canDl = 'download' in a;
      a.href = url;
      if (canDl) a.download = fname;
      a.rel = 'noopener';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { try { URL.revokeObjectURL(url) } catch (e) { } }, 8000);
      if (canDl) toast('명함 1장을 PNG로 저장했습니다 — 카톡·문자에 붙여 보내세요', 3600);
      else openPngWindow(url);
    }

    var o = splitOrg(me);
    var BASE = '#0A1725';
    var stars = S.items.filter(function (v) { return v.starred })
      .sort(function (a, b) { return b.createdAt - a.createdAt }).slice(0, 3);

    /* 345번 — PNG도 화면과 **같은 가로 명함**(일반 명함 1080×607 = 1.78:1).
       사진은 40%까지 왼쪽으로 넓게, 그 위에 명함 색 반투명 백판을 얹고 글자를 앉힌다. */
    var CARDH = 607;
    /* 345번 2차 — 사진은 **왼쪽 52%**로 넓게, 백판은 오른쪽 3.2% 여백으로 사진 위에 살짝 겹친다 */
    var PW = W, PX = 0;   /* 사진은 명함 전체에 깔리고, 그 위에 오른쪽 자막 백판이 앉는다 */
    var PLY = 22;
    var PLX = Math.round(W * 0.455), PLW = Math.round(W * 0.968) - PLX, PLH = CARDH - PLY * 2;
    var TX = PLX + 34, TW = PLX + PLW - 30 - TX;
    var picSrc = me.photo || DEFAULT_PHOTO;

    var extra = [];
    if (me.fax) extra.push({ k: 'fax', v: me.fax });
    if (me.email) extra.push({ k: 'mail', v: me.email });
    if (me.bizAddr) extra.push({ k: 'addr', v: me.bizAddr });

    /* ★ 띠 — 사진은 왼쪽, 글은 오른쪽(가로 띠). 통째로 가로형이 되게 낮게 잡는다 */
    var BAND_Y = CARDH + 18;
    var BAND_H = 0, BAND_X = 56, BAND_W = W - BAND_X * 2;
    var TH = 108, CELL = 0;
    if (stars.length) {
      CELL = Math.round((BAND_W - 40 - 18 * (stars.length - 1)) / stars.length);
      BAND_H = 48 + TH + 16;
    }
    var H = (stars.length ? BAND_Y + BAND_H + 14 : CARDH) + 14;
    c.width = W; c.height = H;

    function paint(img) {
      /* 357·358 — 화면 명함과 **같은 구도**: 밑그림 전체 → 딥네이비 덮개 → 좌상단 6분의2 창 */
      x.fillStyle = BASE; x.fillRect(0, 0, W, H);
      var cg = x.createLinearGradient(0, 0, W, CARDH);
      cg.addColorStop(0, '#102138'); cg.addColorStop(.55, '#0B1929'); cg.addColorStop(1, '#0A1725');
      x.fillStyle = cg; x.fillRect(0, 0, W, CARDH);

      /* 밑그림 — 명함 전체에 사진 (화면과 같은 위치: object-position 44% 16%) */
      var src = { dx: 0, dy: 0, dw: W, dh: CARDH };
      if (img && (img.naturalWidth || img.width)) {
        var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
        var sc = Math.max(W / iw, CARDH / ih), dw = iw * sc, dh = ih * sc;
        src = { dx: -(dw - W) * 0.44, dy: -(dh - CARDH) * 0.16, dw: dw, dh: dh };
        x.save();
        x.beginPath(); rr(x, 0, 0, W, CARDH, 0); x.clip();
        x.drawImage(img, src.dx, src.dy, src.dw, src.dh);
        x.restore();
      }

      /* 384번 — 사각 창·타원 구멍 없이 사진이 명함 전체에 꽉 깔리고,
         글자가 있는 오른쪽 기둥·아래쪽으로 딥네이비가 자연스럽게 스며든다.
         화면(app.css .bp-veil)과 **같은 두 겹 그라데이션·같은 멈춤점**을 쓴다. */
      VEIL.forEach(function (v) {
        var gr = v.dir === 'x' ? x.createLinearGradient(0, 0, W, 0) : x.createLinearGradient(0, 0, 0, CARDH);
        v.stops.forEach(function (st) { gr.addColorStop(st[0], 'rgba(10,23,37,' + st[1] + ')'); });
        x.fillStyle = gr; x.fillRect(0, 0, W, CARDH);
      });

      /* 글 — 오른쪽 기둥: 상호 · 직책 이름 · 전화 · 팩스 · 메일 · 분야 */
      var TX = Math.round(W * 0.535), TW2 = W - TX - 44;
      var orgF = font(44, 900), orgLines = wrapWords(text(o.org || '전자명함'), orgF, TW2, 2);
      if (orgLines.length === 2 && measure(orgLines[1], orgF) > TW2 * 0.9) { }
      var hasRole = !!me.field;
      var total = orgLines.length * 54 + 12 + 62 + 16 + 62 + 40 + 40 + (hasRole ? 56 : 0);
      var ty = Math.max(34, Math.round((CARDH - total) / 2));

      x.textAlign = 'left';
      x.fillStyle = '#ffffff'; x.font = orgF;
      orgLines.forEach(function (ln, i) { x.fillText(ln, TX, ty + 40 + i * 54); });
      ty += orgLines.length * 54 + 12;

      /* 직책 + 이름 */
      var nx = TX;
      if (o.title) {
        x.fillStyle = '#f2d8a8'; x.font = font(30, 800);
        var tt = clipText(o.title, font(30, 800), TW2 * 0.42);
        x.fillText(tt, nx, ty + 46);
        nx += measure(tt, font(30, 800)) + 14;
      }
      x.fillStyle = '#ffffff'; x.font = font(66, 900);
      x.fillText(clipText(me.name || '이름', font(66, 900), TX + TW2 - nx), nx, ty + 48);
      ty += 62 + 16;

      /* 연락 — 작은 금색 라벨 + 값 (화면의 아이콘 자리) */
      function row(label, value, vs, col) {
        x.fillStyle = '#c9a063'; x.font = font(22, 900);
        x.fillText(label, TX, ty + 40);
        x.fillStyle = col || '#ffffff'; x.font = font(vs, 900);
        x.fillText(clipText(value, font(vs, 900), TW2 - 76), TX + 76, ty + 42);
        ty += (vs > 40 ? 62 : 40);
      }
      row('TEL', me.phone || '—', 52, '#ffffff');
      if (me.fax) row('FAX', me.fax, 30, '#cfe0f3');
      if (me.email) row('MAIL', me.email, 30, '#dfe9f6');

      if (hasRole) {
        ty += 8;
        x.font = font(24, 800);
        var fw = Math.min(TW2, measure(me.field, font(24, 800)) + 46);
        rr(x, TX, ty, fw, 44, 22);
        x.fillStyle = 'rgba(226,186,122,.14)'; x.fill();
        x.strokeStyle = 'rgba(226,186,122,.46)'; x.lineWidth = 2; x.stroke();
        x.fillStyle = '#ffe3b0'; x.font = font(24, 800);
        x.fillText(clipText(me.field, font(24, 800), fw - 40), TX + 20, ty + 30);
      }

      /* 왼쪽 아래 — 창 밑에 주소(2줄) · 맨 아래 한 줄 강점 */
      var aLines = me.bizAddr ? wrapWords(text(me.bizAddr), font(27, 700), Math.round(W * 0.46) - 40, 2) : [];
      var strY = CARDH - 26, addrY = strY - (me.strength ? 42 : 0) - (aLines.length - 1) * 34;
      if (aLines.length) {
        x.fillStyle = '#c9d5e6'; x.font = font(27, 700);
        aLines.forEach(function (ln, i) { x.fillText(ln, 44, addrY + i * 34); });
      }
      if (me.strength) {
        x.fillStyle = '#efdfbd'; x.font = font(26, 800);
        x.fillText(clipText(me.strength, font(26, 800), Math.round(W * 0.46) - 40), 44, strY);
      }

      /* ★ 대표 매물 띠 — 명함 종이 바로 아래. 사진 왼쪽 · 글 오른쪽 */
      if (stars.length) {
        x.fillStyle = 'rgba(255,255,255,.035)';
        rr(x, 24, BAND_Y, W - 48, BAND_H, 22); x.fill();
        x.strokeStyle = 'rgba(255,255,255,.08)'; x.lineWidth = 2;
        rr(x, 24, BAND_Y, W - 48, BAND_H, 22); x.stroke();
        x.fillStyle = '#ffc53d'; x.font = font(25, 900);
        x.fillText('★', BAND_X, BAND_Y + 36);
        x.fillStyle = '#f3e8d3'; x.font = font(26, 900);
        x.fillText('보내 드리는 물건', BAND_X + 34, BAND_Y + 36);
        x.fillStyle = '#8fa2b8'; x.font = font(23, 800);
        x.textAlign = 'right'; x.fillText(stars.length + '건', W - BAND_X, BAND_Y + 36); x.textAlign = 'left';

        stars.forEach(function (it, i4) {
          var bx = BAND_X + 14 + i4 * (CELL + 18);
          var ty = BAND_Y + 48;
          x.save();
          rr(x, bx, ty, TH, TH, 12); x.clip();
          x.fillStyle = '#152038'; x.fillRect(bx, ty, TH, TH);
          if (imgs_by_idx[i4]) cover(x, imgs_by_idx[i4], bx, ty, TH, TH);
          else {
            x.fillStyle = '#18233f'; x.fillRect(bx, ty, TH, TH);
            x.fillStyle = '#71829b'; x.font = font(24, 900); x.textAlign = 'center';
            x.fillText(text(it.kind || '매물').slice(0, 2), bx + TH / 2, ty + TH / 2 + 9);
            x.textAlign = 'left';
          }
          x.restore();
          var txw = CELL - TH - 14;
          var p1 = regionOf(it) + (it.areaP ? ' ' + num(it.areaP) + '평' : (it.areaM2 ? ' ' + num(it.areaM2) + '㎡' : ''));
          x.fillStyle = '#eef3fb'; x.font = font(24, 900);
          x.fillText(clipText(p1, font(24, 900), txw), bx + TH + 12, ty + 46);
          var pv = (it.dealType !== '매매' && it.deposit) ? '보증 ' + money(it.deposit) : money(it.residual || it.price);
          x.fillStyle = '#ffb877'; x.font = font(26, 900);
          x.fillText(clipText(pv, font(26, 900), txw), bx + TH + 12, ty + 80);
          if (it.demo) {
            x.fillStyle = 'rgba(11,19,43,.84)'; rr(x, bx + 6, ty + 6, 52, 28, 7); x.fill();
            x.fillStyle = '#ffd7a4'; x.font = font(18, 900); x.fillText('예시', bx + 14, ty + 26);
          }
        });
      }

      exportPng();
    }
    /* 낱말 단위로 줄을 나눈다 — 낱말 중간에서 끊기지 않게 */
    function wrapWords(t, ft, maxW, maxLines) {
      x.font = ft;
      var words = text(t).split(/\s+/).filter(Boolean), rows = [], cur = '';
      for (var i = 0; i < words.length; i++) {
        var cand = cur ? cur + ' ' + words[i] : words[i];
        if (x.measureText(cand).width <= maxW || !cur) {
          /* 낱말 하나가 폭보다 길면 글자 단위로 자른다 */
          if (!cur && x.measureText(cand).width > maxW) {
            var rest = cand;
            while (rest.length > 1 && x.measureText(rest).width > maxW) {
              var cut2 = rest.length;
              while (cut2 > 1 && x.measureText(rest.slice(0, cut2)).width > maxW) cut2--;
              rows.push(rest.slice(0, cut2));
              rest = rest.slice(cut2);
              if (rows.length >= maxLines) return rows.slice(0, maxLines);
            }
            cur = rest;
          } else cur = cand;
        } else { rows.push(cur); cur = words[i]; }
        if (rows.length >= maxLines) return rows.slice(0, maxLines);
      }
      if (cur && rows.length < maxLines) rows.push(cur);
      return rows;
    }
    function clipText(t, ft, maxW) {
      var s2 = text(t);
      if (measure(s2, ft) <= maxW) return s2;
      while (s2.length > 2 && measure(s2 + '…', ft) > maxW) s2 = s2.slice(0, -1);
      return s2 + '…';
    }

    /* 별표 매물 사진 — PNG에 그려 넣는다(없으면 지도 대신 빈 칸) */
    var imgs_by_idx = [];
    var picJobs = [];
    if (picSrc) picJobs.push(loadPic(picSrc));
    else picJobs.push(Promise.resolve(null));
    stars.forEach(function (it) {
      var p0 = (it.photos || [])[0];
      picJobs.push(p0 ? loadPic(p0) : Promise.resolve(null));
    });
    function loadPic(src) {
      return new Promise(function (res) {
        var im = new Image(), done = false;
        function fin(v) { if (done) return; done = true; res(v); }
        /* 원격 사진이 캔버스를 오염시켜 저장이 막히지 않게 CORS 허용으로 받는다 */
        if (!/^data:/i.test(src)) im.crossOrigin = 'anonymous';
        im.onload = function () { fin((im.naturalWidth || im.width) ? im : null) };
        im.onerror = function () { fin(null) };
        im.src = src;
        setTimeout(function () { fin(null) }, 6000);
      });
    }
    toast('명함 이미지를 만드는 중입니다', 1400);
    Promise.all(picJobs).then(function (list) {
      var main = list[0] || null;
      for (var k = 1; k < list.length; k++) imgs_by_idx[k - 1] = list[k];
      try { paint(main) } catch (e) { try { paint(null) } catch (e2) { toast('명함 이미지를 만들지 못했습니다 — 사진을 바꿔 다시 해 주세요', 3200) } }
    }).catch(function () { paint(null) });
  }

  /* ---------------- ③ 매물장 ---------------- */
  var filter = '전체';
  function viewList() {
    var h = '';
    h += '<div class="page-h"><b>내 매물장</b><span>' + S.items.length + '건</span></div>';
    h += '<button class="paste" id="btnPaste">' + IC.plus + '<b>문자 붙여넣기 → 5초 매물장</b><em>받은 매물 문자를 그대로 넣으면 물건표가 됩니다</em></button>';

    if (S.items.some(function (x) { return x.demo }) && !LS.get(K.tip, {}).demo) {
      h += '<div class="bubble" id="tipDemo"><b>예시 매물 3건</b>으로 모양을 보여 드립니다. 문자를 넣으면 내 매물로 바뀝니다.<button id="tipDemoX">예시 지우기</button></div>';
    }

    h += '<div class="chips" id="filter">';
    ['전체', '토지', '건물', '상가', '급매'].forEach(function (f) {
      h += '<button class="chip' + (f === filter ? ' on' : '') + '" data-f="' + f + '">' + f + '</button>';
    });
    h += '</div>';

    if (!LS.get(K.tip, {}).star && !S.items.some(function (x) { return x.demo })) {
      h += '<div class="bubble tip" id="tipStar"><b>★</b> 별표를 누르면 명함 맨 위「새 물건표」로 올라가 손님에게 먼저 보입니다.'
        + '<button id="tipStarX">알겠습니다</button></div>';
    }

    var items = S.items.slice().sort(function (a, b) {
      if (!!b.starred !== !!a.starred) return (b.starred ? 1 : 0) - (a.starred ? 1 : 0);
      return b.createdAt - a.createdAt;
    }).filter(fMatch);

    if (!items.length) h += '<div class="empty">이 분류에 매물이 없습니다.</div>';

    items.forEach(function (it) {
      var gbTxt = it.hid ? '번지 가림' : it.gb ? '4대 공부 ✓' : (it.addr ? (it.gbSt === 'err' || it.gbSt === 'notfound' ? '주소 확인 필요' : '4대 공부 받는 중') : '소재지 미정');
      var sender = it.sender || '';
      h += '<div class="row" data-id="' + it.id + '">'
        + '<a class="rth" href="#/item/' + it.id + '">' + thumb(it) + (it.demo ? '<i class="dm">예시</i>' : '') + '</a>'
        + '<a class="rbd" href="#/item/' + it.id + '">'
        + (sender ? '<span class="from">' + esc(sender) + '</span>' : '')
        + '<b>' + esc(it.title || '매물') + '</b>'
        + '<span class="pr">' + esc(it.dealType !== '매매' && it.deposit ? '보증 ' + money(it.deposit) + (it.monthly ? ' / 월 ' + money(it.monthly) : '') : money(it.price))
        + (pyPrice(it) ? ' <i>평당 ' + money(pyPrice(it)) + '</i>' : '') + '</span>'
        + '<span class="sub">' + areaLine(it) + ' · ' + esc(it.addr || '소재지 미정') + ' · ' + gbTxt + '</span>'
        + '</a>'
        + '<button class="star' + (it.starred ? ' on' : '') + '" data-star="' + it.id + '" aria-label="별표">' + (it.starred ? IC.starOn : IC.star) + '</button>'
        + '<div class="racts" data-id="' + it.id + '">'
        + '<button type="button" data-act="share">보내기</button>'
        + '<button type="button" data-act="poster">A4 포스터</button>'
        + '<button type="button" data-act="detail">상세</button>'
        + '<button type="button" class="del" data-act="del">버리기</button>'
        + '</div>'
        + '</div>';
    });

    h += '<button class="btn sm ghost wide" id="btnClearAll" type="button" style="margin:14px 0 0">매물장 비우기 (검수용 정리)</button>';
    h += '<p class="tiny">★ 별표를 누르면 명함 맨 위「새 물건표」로 올라갑니다.</p>';
    $('#v-list').innerHTML = h;
    items.slice(0, 12).forEach(ensureGeo);
    /* 매물장을 열면 보이는 매물부터 4대 공부를 미리 받아 둔다 — 상세·물건표가 기다리지 않게
       · 한 번에 최대 4건, 한 기기에서 한 번만(지도·대장 호출 아끼기) */
    var pre = 0;
    items.forEach(function (it) {
      if (pre >= 4) return;
      if (it.demo || it.gb || !it.addr || listPre[it.id]) return;
      if (it.gbSt === 'err' || it.gbSt === 'notfound' || it.gbSt === 'noaddr' || it.gbSt === 'engine') return;
      listPre[it.id] = 1; pre++;
      if (g.KTS_PARCEL) KTS_PARCEL.ensure(it).then(function () { save(); });
    });

    $('#btnPaste').addEventListener('click', function () { go('#/new'); });
    /* 407번 — 매물장 리스트에서 보내기·버리기·A4 포스터·상세를 바로 실행 */
    $$('#v-list .racts').forEach(function (bar) {
      bar.addEventListener('click', function (e) {
        var b = e.target.closest('[data-act]');
        if (!b) return;
        e.preventDefault(); e.stopPropagation();
        var it = byId(bar.getAttribute('data-id'));
        if (!it) return;
        var act = b.getAttribute('data-act');
        if (act === 'share') { shareItem(it); return; }
        if (act === 'poster') { window.open(posterUrl(it.id), '_blank'); return; }
        if (act === 'detail') { go('#/item/' + it.id); return; }
        if (act === 'del') {
          var nm = it.title || '이 매물';
          if (!window.confirm('「' + nm + '」을(를) 매물장에서 버릴까요?')) return;
          S.items = S.items.filter(function (x) { return x.id !== it.id });
          save(); toast('매물장에서 버렸습니다'); viewList();
        }
      });
    });
    $$('#filter .chip').forEach(function (b) {
      b.addEventListener('click', function () { filter = b.getAttribute('data-f'); viewList(); });
    });
    $$('[data-star]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        var it = byId(b.getAttribute('data-star'));
        if (!it) return;
        it.starred = !it.starred; save();
        toast(it.starred ? '명함 맨 위「새 물건표」에 올렸습니다' : '별표를 뺐습니다');
        viewList();
      });
    });
    var ts = $('#tipStar');
    if (ts) $('#tipStarX').addEventListener('click', function () {
      var t = LS.get(K.tip, {}); t.star = 1; LS.set(K.tip, t); ts.remove();
    });
    var ca = $('#btnClearAll');
    if (ca) ca.addEventListener('click', function () {
      if (!S.items.length) { toast('매물장이 이미 비어 있습니다'); return; }
      if (!confirm('매물장 ' + S.items.length + '건을 모두 지웁니다. 되돌릴 수 없습니다.')) return;
      S.items = []; save(); toast('매물장을 비웠습니다'); viewList();
    });
    var td = $('#tipDemo');
    if (td) $('#tipDemoX').addEventListener('click', function () {
      S.items = S.items.filter(function (x) { return !x.demo }); save();
      var t = LS.get(K.tip, {}); t.demo = 1; LS.set(K.tip, t);
      viewList();
    });
  }

  var listPre = {}, cardPre = {};

  function fMatch(it) {
    if (filter === '전체') return true;
    if (filter === '급매') return (it.tags || []).indexOf('급매') >= 0;
    if (filter === '토지') return ['임야', '답', '농지', '대지', '토지', '과수원', '야적장'].indexOf(it.kind) >= 0;
    if (filter === '건물') return ['주택', '빌라', '아파트', '오피스텔', '공장', '창고'].indexOf(it.kind) >= 0;
    if (filter === '상가') return ['상가'].indexOf(it.kind) >= 0;
    return true;
  }

  function byId(id) {
    for (var i = 0; i < S.items.length; i++) if (S.items[i].id === id) return S.items[i];
    for (i = 0; i < S.items.length; i++) if (S.items[i].bc === id) return S.items[i];   /* 649 — 서버에 올라가 번호가 바뀐 물건 */
    return g.KTS_OWNER ? KTS_OWNER.find(id) : null;
  }

  /* ---------------- ④ 문자 → 5초 ---------------- */
  var pending = null;
  /* 390번 — 문자 넣기 화면에서 사진도 바로 첨부(최대 6장, 고른 순서 그대로) → 담으면 물건표로 넘어간다 */
  var newPhotos = [];
  var NEW_PH_MAX = 6;
  function newPhotoBox() {
    var h = '<div class="np-box" id="npBox">';
    h += '<div class="np-h"><b>사진 첨부</b><span>' + (newPhotos.length ? newPhotos.length + '장 · 앞의 1장이 대표' : '최대 ' + NEW_PH_MAX + '장 · 없으면 지적항공도로 마감') + '</span></div>';
    h += '<div class="np-row">';
    newPhotos.forEach(function (s, i) {
      h += '<span class="np-th"><img src="' + esc(s) + '" alt="사진 ' + (i + 1) + '">' + (i === 0 ? '<em>대표</em>' : '') + '<i role="button" aria-label="사진 빼기" data-np-del="' + i + '">✕</i></span>';
    });
    if (newPhotos.length < NEW_PH_MAX) {
      h += '<label class="np-add">' + IC.plus + '<span>사진</span><input type="file" id="npFile" accept="image/*" multiple></label>';
    }
    h += '</div></div>';
    return h;
  }
  function bindNewPhotos() {
    var box = $('#npBox'); if (!box) return;
    var inp = $('#npFile');
    if (inp) inp.addEventListener('change', function () {
      var files = Array.prototype.slice.call(inp.files || []).slice(0, NEW_PH_MAX - newPhotos.length);
      if (!files.length) return;
      /* 줄이는 시간이 사진마다 달라도 고른 순서 그대로 — 끝난 순서(push)가 아니라 인덱스 자리에 */
      var out = new Array(files.length), left = files.length;
      files.forEach(function (f, i) {
        compress(f, function (data) {
          out[i] = data || '';
          if (--left > 0) return;
          newPhotos = newPhotos.concat(out.filter(Boolean)).slice(0, NEW_PH_MAX);
          repaintNewPhotos();
          toast('사진 ' + newPhotos.length + '장을 붙였습니다');
        }, 1400, 0.82);
      });
    });
    Array.prototype.forEach.call(box.querySelectorAll('[data-np-del]'), function (b) {
      b.addEventListener('click', function (e) {
        e.preventDefault();
        newPhotos.splice(+b.getAttribute('data-np-del'), 1);
        repaintNewPhotos();
      });
    });
  }
  function repaintNewPhotos() {
    var box = $('#npBox'); if (!box) return;
    box.outerHTML = newPhotoBox();
    bindNewPhotos();
  }
  function viewNew() {
    if (pending) { viewNewPreview(); return; }
    var h = '';
    h += '<div class="page-h"><b>문자 넣기</b><span>5초</span></div>';
    h += '<div class="step"><i>1</i><b>받은 매물 문자를 그대로 붙여넣으세요</b></div>';
    h += '<textarea id="raw" class="ta" placeholder="예)&#10;[한빛부동산] 가평 북면 목동리 271 임야 1,200평 매매 3억8천 보전관리 010-2345-6789"></textarea>';
    h += '<div class="ta-row"><button class="btn sm" id="btnClip">' + IC.copy + ' 붙여넣기</button><button class="btn sm" id="btnClear">지우기</button></div>';
    h += '<button class="advbtn" id="btnAdv" type="button">⋯ 사진 · AI 보정 (필요할 때만)</button>';
    h += '<div class="advbox" id="advBox" hidden><div class="advh"><b>사진 · AI 보정</b><button class="icob" id="advX" type="button" aria-label="닫기">✕</button></div>';
    h += newPhotoBox();
    h += '<p class="tiny">Gemini 열쇠는 「요금」 화면에서 넣습니다. 여기서는 사진만 붙이면 됩니다.</p></div>';
    h += '<button class="big" id="btnParse">한 번에 매물장 만들기</button>';
    h += '<p class="tiny">소재지는 4대 공부(토지·건축물·지적·이용계획)까지 자동으로 붙습니다. 사진은 물건표에 그대로 들어갑니다.</p>';
    $('#v-new').innerHTML = h;
    bindNewPhotos();

    /* 407번 — 문자 수집기·공유로 들어온 매물은 묻지 않고 곧바로 매물장에 담는다(복사·붙여넣기 0).
       담은 뒤 매물장으로 보내고, 이상하면 거기서 고치면 된다. */
    var shared = LS.get(K.shared, '');
    if (shared) {
      LS.set(K.shared, '');
      if (g.KTS_PARSE) {
        try {
          pending = g.KTS_PARSE.parse(shared);
          var auto = commitPending(false);
          if (auto) {
            toast('문자에서 매물 1건을 바로 담았습니다 — 누르면 4대 공부·물건표', 2800);
            go('#/list');
            return;
          }
        } catch (e) { }
        pending = null;
      }
      $('#raw').value = shared;
    }

    $('#btnClip').addEventListener('click', function () {
      if (!navigator.clipboard || !navigator.clipboard.readText) { toast('붙여넣기 칸을 길게 눌러 붙여넣어 주세요'); return; }
      navigator.clipboard.readText().then(function (t) {
        $('#raw').value = t || ''; toast('붙여넣었습니다'); doParse();
      }).catch(function () { toast('붙여넣기 칸을 길게 눌러 붙여넣어 주세요'); });
    });
    $('#btnClear').addEventListener('click', function () { $('#raw').value = ''; });
    $('#btnParse').addEventListener('click', doParse);
    /* 407번 — 복잡한 칸은 평소 숨김. 버튼으로 열었다가 X로 닫는다 */
    if ($('#btnAdv')) $('#btnAdv').addEventListener('click', function () {
      var b = $('#advBox'); if (b) b.hidden = false;
      bindNewPhotos();
    });
    if ($('#advX')) $('#advX').addEventListener('click', function () {
      var b = $('#advBox'); if (b) b.hidden = true;
    });
  }

  function doParse() {
    var raw = ($('#raw') && $('#raw').value || '').trim();
    if (!raw) { toast('문자를 먼저 붙여넣어 주세요'); return; }
    if (!g.KTS_PARSE) { toast('잠시 후 다시 시도해 주세요'); return; }
    pending = g.KTS_PARSE.parse(raw);
    viewNewPreview();
    /* 373 — 규칙이 놓친 빈칸은 AI가 채운다(열쇠가 있는 기기만). 늦게 와도 미리보기를 다시 그린다 */
    aiFill(raw, pending).then(function (ai) {
      var n = aiMerge(pending, ai);
      if (n > 0) {
        pending.aiFilled = n;
        viewNewPreview();
        toast('AI가 빈칸 ' + n + '곳을 채웠습니다', 2600);
      }
    }).catch(function () { });
  }

  /* 349번 — 집합건물은 대지면적이 없어 「면적 미정」으로 보이던 것 → 전유·분양·평수로 보여 준다 */
  function areaLine(it) {
    var gb = it.gb || {};
    if (!it.exposM2 && gb.exposM2) it.exposM2 = gb.exposM2;
    if (it.areaP) return num(it.areaP) + '평';
    if (it.areaM2) return num(Math.round(it.areaM2 / 3.305785)) + '평';
    if (it.exposM2) return '전유 ' + num(Math.round(it.exposM2 / 3.305785)) + '평';
    if (it.buildM2) return num(Math.round(it.buildM2 / 3.305785)) + '평';
    return '면적 미정';
  }
  function areaTxt(m2) {
    if (!m2) return '';
    return num(m2, 1) + '㎡ (' + num(Math.round(m2 / 3.305785)) + '평)';
  }
  function tableRows(p) {
    var land = p.landM2 || p.areaM2;
    var priceTxt = p.dealType !== '매매' && p.deposit
      ? '보증금 ' + money(p.deposit) + (p.monthly ? ' / 월 ' + money(p.monthly) : '')
      : money(p.price);
    var rows = [
      ['종류', p.kind || '—'],
      ['소재지', p.addr || '—']
    ];
    /* 302수리C — 상가·건물은 대지·건물·층을 가려 적는다(없는 칸은 만들지 않는다) */
    if (p.buildM2) { rows.push(['대지', land ? areaTxt(land) : '—']); rows.push(['건물', areaTxt(p.buildM2)]); }
    else rows.push(['면적', land ? areaTxt(land) : '—']);
    if (p.floor) rows.push(['층수', p.floor + '층']);
    rows.push(['가격', priceTxt]);
    if (p.loan) rows.push(['융자', money(p.loan) + ' 승계']);
    /* 370 — 건물면적(buildM2)이 없어도 보증금·월세는 보여 준다(예전 버그) */
    if (p.deposit || p.monthly) {
      rows.push(['임대', [p.deposit ? '보증금 ' + money(p.deposit) : '', p.monthly ? '월 ' + money(p.monthly) : ''].filter(Boolean).join(' / ')]);
    }
    if (p.interest) rows.push(['이자', money(p.interest)]);
    if (p.lease && p.lease.length) {
      rows.push(['임대차', p.lease.map(function (r) {
        return [r.floor, r.use].filter(Boolean).join(' ') + ' ' + (r.deposit ? '보 ' + money(r.deposit) : '') + (r.monthly ? '/월 ' + money(r.monthly) : '');
      }).join(' · ')]);
    }
    rows.push(['특징', (p.tags || []).join(' ') || '—']);
    rows.push(['연락처', p.phone || '—']);
    return rows.map(function (r) {
      return '<tr><th>' + r[0] + '</th><td>' + esc(r[1]) + '</td></tr>';
    }).join('');
  }


  /* ------------------------------------------------------------------------
     373 — 2단 구조: ① 규칙 파서(위) ② AI가 규칙이 놓친 빈칸만 보강
     · 열쇠(localStorage 'kts_ai_key')가 있는 기기에서만 돈다. 없으면 조용히 건너뛴다.
     · 규칙이 채운 값은 건드리지 않는다(빈칸·임대차 표만).
     ------------------------------------------------------------------------ */
  function aiKey() {
    var k = '';
    try { k = localStorage.getItem('kts_ai_key') || localStorage.getItem('kts_gemini_key') || ''; } catch (e) { }
    if (k && !/^__/.test(k)) return k;
    try { if (g.KTS_AI && KTS_AI.key) return KTS_AI.key; } catch (e) { }
    return '';
  }
  function aiFill(raw, p) {
    var key = aiKey();
    if (!key || !g.fetch) return Promise.resolve(null);
    var prompt = '너는 한국 부동산 매물 문자를 정리하는 도우미다. 아래 문자에서 값이 분명한 것만 뽑아 JSON으로만 답한다.\n'
      + '규칙: 숫자는 원 단위 정수. 모르면 null. 지어내지 말 것.\n'
      + '형식: {"addr":string|null,"price":number|null,"deposit":number|null,"monthly":number|null,'
      + '"loan":number|null,"interest":number|null,"buildM2":number|null,"areaM2":number|null,"zone":string|null,'
      + '"lease":[{"floor":string,"use":string,"deposit":number|null,"monthly":number|null}],'
      + '"points":[string]}\n'
      + 'points에는 문자에 있는 사실만 한 줄씩(예: "보증금 5천 / 월 420만", "융자 7억5천 이자 287만").\n'
      + '이미 규칙이 뽑은 값: ' + JSON.stringify({ addr: p.addr, price: p.price, deposit: p.deposit, monthly: p.monthly, loan: p.loan }) + '\n'
      + '문자:\n' + String(raw).slice(0, 1800);
    var models = ['gemini-flash-lite-latest', 'gemini-3.1-flash-lite', 'gemini-3.5-flash'];
    var call = function (i) {
      if (i >= models.length) return Promise.resolve(null);
      return fetch('https://generativelanguage.googleapis.com/v1beta/models/' + models[i] + ':generateContent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0 }
        })
      }).then(function (r) {
        if (!r.ok) return call(i + 1);
        return r.json().then(function (j) {
          var t = ((((j.candidates || [])[0] || {}).content || {}).parts || []).map(function (x) { return x.text || ''; }).join('');
          try { return JSON.parse(String(t).replace(/^\s*```(?:json)?/, '').replace(/```\s*$/, '')); } catch (e) { return null; }
        });
      }).catch(function () { return call(i + 1); });
    };
    return call(0);
  }
  function aiMerge(p, ai) {
    if (!ai || typeof ai !== 'object') return 0;
    var n = 0;
    ['addr', 'price', 'deposit', 'monthly', 'loan', 'interest', 'buildM2', 'areaM2'].forEach(function (k) {
      if ((p[k] == null || p[k] === '' || p[k] === 0) && ai[k]) { p[k] = ai[k]; n++; }
    });
    if (!p.lease && ai.lease && ai.lease.length) { p.lease = ai.lease.slice(0, 8); n++; }
    if ((!p.tags || !p.tags.length) && ai.zone) { p.tags = [ai.zone]; n++; }
    if (ai.points && ai.points.length) { p.aiPoints = ai.points.slice(0, 3); }
    return n;
  }

  /* 등록 화면의 4대 공부 — 물건표·상세와 같은 문구를 쓴다(한 줄 한 항목) */
  function gbPrevHtml(it) {
    var H = '<b>4대 공부</b>';
    var gb = it && it.gb;
    if (!gb || gb.st !== 'OK') {
      var st = it ? it.gbSt : 'noaddr';
      return H + '<p>' + esc((g.KTS_PARCEL && KTS_PARCEL.statusText(st)) || '4대 공부 불러오는 중…') + '</p>';
    }
    var s = g.KTS_PARCEL ? KTS_PARCEL.summary(gb, it) : {};
    var rows = [];
    rows.push(['토지대장', (s.jimok || s.area) ? [s.jimok, s.area ? num(s.area, 1) + '㎡' : ''].filter(Boolean).join(' ') : '정보 없음']);
    rows.push(['건축물대장', s.bld ? s.bld + (s.bldArea ? ' · 연면적 ' + num(s.bldArea, 1) + '㎡' : '') : (s.bldSt === 'EMPTY' ? '건축물 없음' : '정보 없음')]);
    rows.push(['토지이용계획', s.zone || '정보 없음']);
    rows.push(['공시지가', s.jiga ? num(s.jiga) + '원/㎡' + (s.area ? ' · ' + money(Math.round(s.jiga * s.area)) : '') : '정보 없음']);
    return H + rows.map(function (r) { return '<div><span>' + r[0] + '</span><em>' + esc(r[1]) + '</em></div>'; }).join('');
  }
  function syncGbPrev(pv) {
    var box = $('#gbPrev'); if (!box) return;
    box.innerHTML = gbPrevHtml(pv);
  }

  /* 407번 — 담기 동작을 화면 밖에서도 부를 수 있게 꺼냈다.
     문자 수집기에서 문자를 그대로 받으면 화면 확인 없이 바로 매물장에 담는다. */
  function commitPending(toPoster) {
    if (!pending) return null;
    var p = pending;
    var it = baseItem(p);
    if (p._gbIt && p._gbIt.gb) g.KTS_PARCEL && KTS_PARCEL.apply(it, p._gbIt.gb);
    /* 별표는 당사자가 직접 누를 때만 — 새 매물이 명함에 저절로 올라가지 않는다 */
    it.starred = false;
    it.photos = (typeof newPhotos !== 'undefined' && newPhotos ? newPhotos.slice(0, NEW_PH_MAX) : []);
    S.items.push(it);
    clearTimeout(saveTimer);
    try { localStorage.setItem(K.items, JSON.stringify(S.items)); } catch (e) {
      it.photos = []; toast('사진이 너무 커서 사진 없이 담았습니다 — 물건표에서 다시 넣어 주세요', 3600);
      try { localStorage.setItem(K.items, JSON.stringify(S.items)); } catch (e2) { }
    }
    save();
    /* 저장 시점에 한 번 더 — 등록 화면에서 이미 받았으면 캐시에서 즉시(같은 지번 재조회 없음) */
    if (g.KTS_PARCEL && it.addr) KTS_PARCEL.ensure(it).then(function () { KTS_PARCEL.putItem(it); });
    pending = null; newPhotos = [];
    g.dispatchEvent(new Event('kts:bc-changed'));   /* 649 — 자동매물장으로 올리라는 신호 */
    return it;
  }

  function viewNewPreview() {
    var p = pending;
    var h = '';
    h += '<div class="page-h"><b>물건표 완성</b><span>' + ((p.missing && p.missing.length) ? p.missing.join('·') + ' 확인' : (p.aiFilled ? 'AI 보강 ' + p.aiFilled + '곳' : '모두 채움')) + '</span></div>';
    h += '<div class="obj-table"><div class="ot-h">물 건 표</div><table>' + tableRows(p) + '</table></div>';
    h += '<div class="gb-prev" id="gbPrev">' + gbPrevHtml(p._gbIt) + '</div>';
    if (p.missing && p.missing.length) {
      h += '<p class="warnline">문자에 ' + p.missing.join('·') + '이(가) 없습니다. 담은 뒤 매물 상세에서 고칠 수 있습니다.</p>';
    }
    h += newPhotoBox();
    h += '<button class="big" id="btnPoster">' + IC.plus + ' 담고 물건표로 바로 가기</button>';
    h += '<button class="btn wide2" id="btnSave">매물장에만 담기</button>';
    h += '<button class="btn ghost wide2" id="btnAgain">다시 넣기</button>';
    $('#v-new').innerHTML = h;
    bindNewPhotos();
    /* 등록하는 순간 4대 공부를 한 번 받아 둔다 — 담으면 상세·매물장·물건표가 바로 쓴다 */
    var pv = p._gbIt;
    if (!pv && p.addr) pv = p._gbIt = { addr: p.addr, gb: null, gbSt: 'loading' };
    if (pv && g.KTS_PARCEL) {
      pv.addr = pv.addr || p.addr;
      syncGbPrev(pv);
      KTS_PARCEL.ensure(pv, { onUpdate: function () { syncGbPrev(pv); } }).then(function () { syncGbPrev(pv); });
    }
    function commit(toPoster) {
      var it = commitPending(true);
      if (!it) return;
      if (!toPoster) {
        toast('매물장에 담았습니다 — 명함에 올리려면 매물장에서 ★를 누르세요', 3200);
        setTimeout(function () { go('#/item/' + it.id); }, 220);
        return;
      }
      toast('물건표로 넘어갑니다 — 사진 ' + it.photos.length + '장', 2000);
      setTimeout(function () { location.href = posterUrl(it.id); }, 220);
    }
    $('#btnPoster').addEventListener('click', function () { commit(true); });
    $('#btnSave').addEventListener('click', function () { commit(false); });
    $('#btnAgain').addEventListener('click', function () { pending = null; viewNew(); });
  }

  /* ---------------- ④ 상세 ---------------- */
  var ZONE = {
    '제1종전용주거지역': [50, 100], '제2종전용주거지역': [50, 150], '제1종일반주거지역': [60, 150],
    '제2종일반주거지역': [60, 200], '제3종일반주거지역': [50, 300], '준주거지역': [70, 400],
    '중심상업지역': [90, 1000], '일반상업지역': [80, 800], '근린상업지역': [70, 600], '유통상업지역': [80, 700],
    '전용공업지역': [70, 300], '일반공업지역': [70, 350], '준공업지역': [70, 400],
    '보전녹지지역': [20, 80], '생산녹지지역': [20, 100], '자연녹지지역': [20, 100],
    '보전관리지역': [20, 80], '생산관리지역': [20, 80], '계획관리지역': [40, 100],
    '농림지역': [20, 80], '자연환경보전지역': [20, 80]
  };

  function useNames(gb) {
    return ((gb && gb.use) || []).map(function (u) { return u.nm }).filter(Boolean);
  }
  function zoneName(gb) {
    var list = useNames(gb);
    for (var i = 0; i < list.length; i++) if (/지역$/.test(list[i]) && ZONE[list[i]]) return list[i];
    for (var j = 0; j < list.length; j++) if (/지역$/.test(list[j])) return list[j];
    return (gb && gb.char && gb.char.prposArea1Nm) || '';
  }
  function jigaPerM2(gb) {
    if (!gb) return null;
    if (gb.price && +gb.price.pblntfPclnd) return +gb.price.pblntfPclnd;
    if (gb.char && +gb.char.pblntfPclnd) return +gb.char.pblntfPclnd;
    if (gb.jiga) return +gb.jiga;
    return null;
  }

  /* ---------------- ④ 상세 ---------------- */
  var mapView = {}, terrCache = {}, txQ = {};

  function priceOf(it) {
    /* 349번 — 매가는 매매 대금만, 잔가는 「실투」를 넣었을 때만 기본으로 보여 준다 */
    var mode = it.priceMode || (it.realInvest != null ? 'residual' : 'sale');
    var residual = it.residual != null ? it.residual
      : (it.price ? Math.max(0, it.price - (it.loan || 0) - (it.deposit || 0)) : null);
    return {
      mode: mode,
      residual: residual,
      label: mode === 'sale' ? '매매가' : (mode === 'exchange' ? '교환가' : '잔가(실투수)'),
      text: mode === 'sale' ? money(it.price) : (mode === 'exchange' ? (it.exchange ? money(it.exchange) : '교환 협의') : money(residual)),
      /* 매가 기준에서는 잔가를 계산해 보여 주지 않는다(349번) */
      sub: (mode === 'sale'
        ? [it.loan ? '융자 ' + money(it.loan) + ' 승계' : '', it.deposit ? '보증금 ' + money(it.deposit) : '']
        : [
          it.price ? '매매 ' + money(it.price) : '',
          it.loan ? '융자 ' + money(it.loan) + ' 승계' : ''
        ]).filter(Boolean).join(' · ')
    };
  }

  function viewDetail(id) {
    var it = byId(id);
    if (!it) { go('#/list'); return; }
    ensureFull(it);
    if (!mapView[it.id]) mapView[it.id] = '지도';

    var gb = it.gb || {};
    var jiga = jigaPerM2(gb);
    var zone = zoneName(gb) || it.zone || '';
    var pr = priceOf(it);
    var owner = true;                       /* 이 화면은 주인(중개사) 화면 */
    var cover = it.cover || 0;
    var photos = (it.photos || []).filter(Boolean);

    var h = '';
    h += '<div class="dhead"><button class="icob" id="btnBack">' + IC.back + '</button>'
      + '<b>매물 상세</b><span class="sp"></span>'
      + '<button class="icob" id="btnEditItem" aria-label="매물 고치기">' + IC.pen + '</button>'
      + '<button class="icob" id="btnShareItem">' + IC.share + '</button>'
      /* 349번 — 물건표에서 담은 매물을 잘못 담았을 때 지울 길이 없었다 → 지우기 단추 */
      + '<button class="icob" id="btnDelItem" aria-label="매물 지우기">'
      + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg></button></div>';
    if (editing === it.id) h += editBlock(it);

    /* ---- 사진: 대표 크게 + 보조 썸네일 정렬(282번) ---- */
    h += '<div class="hero2">';
    if (photos.length) {
      h += '<div class="hmain" id="hmain"><img src="' + esc(photos[cover] || photos[0]) + '" alt=""></div>';
      if (photos.length > 1) {
        h += '<div class="hthumbs">';
        photos.forEach(function (p, i) {
          h += '<button type="button" class="hth' + (i === cover ? ' on' : '') + '" data-ph="' + i + '"><img src="' + p + '" alt=""></button>';
        });
        h += '</div>';
      }
    } else {
      var m0 = mapImg(it, '위성');
      h += '<div class="hmain">' + (m0
        ? '<img src="' + m0 + '" alt="지적항공도" onerror="this.parentNode.classList.add(\'noimg-on\');this.remove()">'
        : '<div class="noimg">' + IC.map + '<span>사진을 넣으면 크게 보입니다</span></div>') + '<i class="tagmap">위성·지적 자동</i></div>';
    }
    h += '<button class="photo-add" id="btnPhoto">' + IC.plus + ' 사진</button>';
    h += '</div>';

    /* ---- 지도: 일반·위성·경사도·3D 선택(280번) ---- */
    h += '<div class="mapbox">';
    h += '<div class="mswitch" id="mswitch">';
    ['지도', '위성', '지적', '경사도', '3D'].forEach(function (v) {
      h += '<button type="button" data-map="' + v + '"' + (mapView[it.id] === v ? ' class="on"' : '') + '>' + v + '</button>';
    });
    h += '</div>';
    h += '<div class="mstage" id="mstage"></div>';
    h += '<p class="mnote" id="mnote"></p>';
    h += '</div>';

    /* ---- 제목 · 가격(잔가 기본 · 284번) ---- */
    h += '<div class="dtitle"><b>' + esc(it.title || '매물') + '</b>'
      + '<button class="star big' + (it.starred ? ' on' : '') + '" id="btnStar">' + (it.starred ? IC.starOn : IC.star) + '</button></div>';
    h += '<div class="price-big"><span>' + pr.label + '</span><b>' + esc(pr.text) + '</b>'
      + (pr.sub ? '<em>' + esc(pr.sub) + '</em>' : '') + '</div>';
    /* 주인 전용 선택창 — 손님 화면에는 나오지 않는다 */
    if (owner) {
      h += '<div class="pmode" id="pmode">';
      [['residual', '잔가'], ['sale', '매가'], ['exchange', '교환가']].forEach(function (x) {
        h += '<button type="button" data-pm="' + x[0] + '"' + (pr.mode === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>';
      });
      h += '</div>';
    }
    h += '<div class="kpis">'
      + '<div class="kpi"><span>면적</span><b>' + (it.areaP ? num(it.areaP) + '평' : '미정') + '</b><em>' + (it.areaM2 ? num(it.areaM2, 1) + '㎡' : '') + '</em></div>'
      + '<div class="kpi"><span>평당</span><b>' + (pyPrice(it) ? money(pyPrice(it)) : '—') + '</b></div>'
      + '<div class="kpi"><span>공시지가</span><b>' + (jiga ? num(jiga) + '원' : '—') + '</b><em>㎡당</em></div>'
      + '</div>';
    var jibunDup = it.jibun && String(it.addr || '').replace(/\s/g, '').indexOf(String(it.jibun).replace(/\s/g, '')) >= 0;
    if (it.addr) h += '<div class="addr">' + IC.map + '<span>' + esc(it.addr) + (it.jibun && !jibunDup ? ' (' + esc(it.jibun) + ')' : '') + '</span><button class="lnk sm" id="btnCopyAddr">복사</button></div>';
    if (it.tags && it.tags.length) h += '<div class="tags">' + it.tags.map(function (t) { return '<i>' + esc(t) + '</i>' }).join('') + '</div>';

    /* ---- 물건표(프리미엄 1장) ---- */
    h += '<div class="brief-cta">';
    h += '<div class="bc-h"><b>물건표 · 1장 브리핑</b><span>가로 16:9 · 세로 9:16</span></div>';
    h += '<div class="bc-acts"><a class="btn sm main" href="' + esc(posterUrl(it.id)) + '">물건표 열기 · 고치기</a>'
      + '<button class="btn sm" id="btnBriefImg">이미지 받기</button></div>';
    h += '<p class="tiny">손님에게는 잔가만 크게 보입니다. 권리·감정·실거래는 넣고 빼실 수 있습니다.</p>';
    h += '</div>';

    /* ---- 4대 공부 (접기) ---- */
    h += '<details class="acc" open><summary><b>4대 공부</b><span>' + gbLabel(it) + '</span></summary>';
    h += '<div class="gongbu">' + gongbuTiles(it, gb, jiga, zone) + '</div>';
    h += '<a class="wide ghost" href="../gongbu/?q=' + encodeURIComponent(it.addr || '') + '" target="_blank" rel="noopener">4대 공부 원문 · PDF/이미지 저장 ' + IC.doc + '</a>';
    if (it.gbSt === 'err' || it.gbSt === 'notfound' || it.gbSt === 'NOT_FOUND' || it.gbSt === 'engine') h += '<button class="btn ghost wide2" id="btnRetry">4대 공부 다시 불러오기</button>';
    h += '<p class="credit">지도·지적·건축물대장 참고용</p>';
    h += '</details>';

    /* ---- 주변 실거래가 (자동 · 280번) ---- */
    h += '<details class="acc" id="accTx"><summary><b>주변 실거래가</b><span id="txSt">' + (it.tx && it.tx.length ? it.tx.length + '건' : '자동 확인') + '</span></summary>';
    h += '<div id="txBody">' + txHtml(it) + '</div>';
    h += '</details>';

    /* ---- 권리분석 ---- */
    h += '<details class="acc"><summary><b>권리분석</b><span>체크리스트</span></summary>' + rightHtml(it, gb) + '</details>';

    /* ---- 입지·개발 ---- */
    h += '<details class="acc"><summary><b>입지 · 개발 정보</b><span>' + esc(zone || '확인') + '</span></summary>' + locHtml(it, gb, zone) + '</details>';

    /* ---- 감정가 ---- */
    h += '<details class="acc"><summary><b>감정가 · 시세 판단</b><span>' + (it.appraisal ? money(it.appraisal) : '미입력') + '</span></summary>'
      + '<div class="block">' + (it.appraisal
        ? '<ul><li>감정가 <b>' + money(it.appraisal) + '</b>' + (it.price ? ' · 매매가 ' + money(it.price) + (it.appraisal > it.price ? ' (감정가 대비 ' + money(it.appraisal - it.price) + ' 낮음)' : '') : '') + '</li></ul>'
        : '<p class="dim">감정가를 넣으면 물건표에 함께 담깁니다. 매물 고치기에서 넣어 주세요.</p>')
      + '</div></details>';

    /* ---- AI 상담 — 말풍선(280번) ---- */
    h += '<button class="ai-bubble" id="btnAI" type="button"><i>💬</i><span>AI 상담에게 묻기</span></button>';

    $('#v-detail').innerHTML = h;

    /* --- 동작 --- */
    $('#btnBack').addEventListener('click', function () { history.length > 1 ? history.back() : go('#/list'); });
    /* 두 번 눌러 지운다 — 폰에서 확인창(confirm)이 막히는 브라우저도 있어 그 자리에서 끝낸다 */
    $('#btnDelItem').addEventListener('click', function () {
      var b = this;
      if (b.getAttribute('data-armed') !== '1') {
        b.setAttribute('data-armed', '1');
        b.style.color = '#ff7a7a';
        toast('한 번 더 누르면 매물장에서 지웁니다', 2600);
        setTimeout(function () { if (b.getAttribute('data-armed') === '1') { b.removeAttribute('data-armed'); b.style.color = ''; } }, 8000);
        return;
      }
      S.items = S.items.filter(function (x) { return x.id !== it.id });
      save(); toast('매물장에서 지웠습니다'); go('#/list');
    });
    $('#btnShareItem').addEventListener('click', function () { shareItem(it); });
    $('#btnEditItem').addEventListener('click', function () { editing = (editing === it.id) ? null : it.id; render(); });
    var edSave = $('#edSave');
    if (edSave) edSave.addEventListener('click', function () { saveEdit(it); });
    var edCancel = $('#edCancel');
    if (edCancel) edCancel.addEventListener('click', function () { editing = null; render(); });
    $('#btnStar').addEventListener('click', function () {
      it.starred = !it.starred; save(); toast(it.starred ? '명함 맨 위「새 물건표」에 올렸습니다' : '별표를 뺐습니다'); viewDetail(it.id);
    });
    $('#btnAI').addEventListener('click', function () { openAI(it); });
    $('#btnPhoto').addEventListener('click', function () { pickPhoto(it); });
    var ca = $('#btnCopyAddr');
    if (ca) ca.addEventListener('click', function () {
      if (navigator.clipboard) navigator.clipboard.writeText(it.addr).then(function () { toast('주소를 복사했습니다'); });
      else toast(it.addr);
    });
    var rt = $('#btnRetry');
    if (rt) rt.addEventListener('click', function () { it.gb = null; it.gbSt = 'none'; delete fullQ[it.id]; delete fullTried[it.id]; ensureFull(it); });
    $$('[data-ph]').forEach(function (b) {
      b.addEventListener('click', function () { it.cover = +b.getAttribute('data-ph'); save(); viewDetail(it.id); });
    });
    $$('#mswitch button').forEach(function (b) {
      b.addEventListener('click', function () {
        mapView[it.id] = b.getAttribute('data-map');
        $$('#mswitch button').forEach(function (o) { o.classList.toggle('on', o === b); });
        paintMap(it);
      });
    });
    $$('#pmode button').forEach(function (b) {
      b.addEventListener('click', function () {
        it.priceMode = b.getAttribute('data-pm'); save(); viewDetail(it.id);
      });
    });
    $('#btnBriefImg').addEventListener('click', function () { briefImage(it); });
    var accTx = $('#accTx');
    if (accTx.addEventListener) accTx.addEventListener('toggle', function () { if (accTx.open) loadTx(it); });

    paintMap(it);
    if (it.tx === undefined) it.tx = null;
  }

  /* 지도 그림 주소 — 302수리C: 위성과 지적도는 다른 그림(같은 그림이 두 번 나오지 않게) */
  function mapImg(it, kind) {
    if (!it.lat || !it.lon || !g.KTS_GB) return '';
    if (kind === '지적') return KTS_GB.cadUrl(it.lat, it.lon, 900, 560, 17);
    var base = kind === '위성' ? 'PHOTO_HYBRID' : 'GRAPHIC';
    return KTS_GB.mapUrl(it.lat, it.lon, 900, 560, kind === '위성' ? 16 : 16, base);
  }

  function paintMap(it) {
    var stage = $('#mstage'), note = $('#mnote');
    if (!stage) return;
    var v = mapView[it.id] || '지도';
    if (v === '지도' || v === '위성' || v === '지적') {
      var src = mapImg(it, v);
      stage.className = 'mstage';
      stage.innerHTML = src
        ? '<img src="' + src + '" alt="' + v + '">'
        : '<div class="mhint">주소를 넣으면 ' + v + '가 자동으로 붙습니다</div>';
      if (note) note.textContent = v === '지적' ? '지적도 · 참고용' : (v === '위성' ? '항공·위성 사진 · 참고용' : '일반 지도 · 참고용');
      return;
    }
    if (!it.lat || !it.lon) {
      stage.className = 'mstage';
      stage.innerHTML = '<div class="mhint">주소를 넣으면 지형을 계산합니다</div>';
      if (note) note.textContent = '';
      return;
    }
    var key = it.id + ':' + v;
    if (terrCache[it.id]) { paintTerr(stage, note, it, v, terrCache[it.id]); return; }
    stage.className = 'mstage loading';
    stage.innerHTML = '<div class="mhint">지형을 계산하는 중… <i class="dot wait"></i></div>';
    if (note) note.textContent = '공개 수치표고 타일을 받아 계산합니다 (한 번만)';
    if (terrCache['q' + it.id]) return;
    terrCache['q' + it.id] = 1;
    KTS_TERRAIN.load(it.lat, it.lon, function (D) {
      terrCache['q' + it.id] = 0;
      if (!D.ok) {
        stage.className = 'mstage';
        stage.innerHTML = '<div class="mhint">' + esc(D.msg || '지형을 받지 못했습니다') + '</div>';
        return;
      }
      terrCache[it.id] = D;
      if (mapView[it.id] === v) paintTerr(stage, note, it, v, D);
    });
  }
  function paintTerr(stage, note, it, v, D) {
    stage.className = 'mstage';
    stage.innerHTML = '<canvas id="terrCv"></canvas>';
    var cv = $('#terrCv');
    var w = Math.max(300, stage.clientWidth || 360);
    cv.width = Math.round(w * 2); cv.height = Math.round(w * 1.24 * 2);
    cv.style.width = '100%'; cv.style.height = 'auto';
    if (v === '3D') KTS_TERRAIN.threeView(cv, D);
    else KTS_TERRAIN.slopeView(cv, D);
    if (note) {
      note.textContent = v === '3D'
        ? '표고 ' + Math.round(D.min) + '~' + Math.round(D.max) + 'm · 30m 공개 DEM 참고 그림'
        : '필지 주변 평균 경사 ' + D.mean.toFixed(1) + '° · 30m 공개 DEM 참고값(현장 실측 아님)';
    }
  }

  /* 물건표 PNG 한 장 — 손님도 주인도 한 번에 */
  function briefImage(it) {
    if (!g.KTS_BRIEF) { toast('잠시 후 다시 시도해 주세요'); return; }
    if (isKakao && !isIOS) { toast('카톡 안에서는 저장이 막힙니다 — 크롬에서 저장합니다', 2400); setTimeout(openChrome, 700); return; }
    toast('물건표 이미지를 만드는 중입니다', 2000);
    var m = KTS_BRIEF.build(it, S.me);
    /* 302수리C — 위성과 지적도를 따로 넘긴다(사진이 없으면 두 칸으로, 사진이 있으면 지적도 칸으로) */
    m.map = it.map || (g.KTS_GB && it.lat && it.lon ? KTS_GB.mapUrl(it.lat, it.lon, 1000, 700, 16) : '');
    m.cad = it.cad || (g.KTS_GB && it.lat && it.lon ? KTS_GB.cadUrl(it.lat, it.lon, 1000, 700, 17) : '');
    KTS_BRIEF.toCanvas(m, 'port', 2, function (cv) {
      cv.toBlob(function (bum) {
        if (!bum) { toast('이미지를 만들지 못했습니다'); return; }
        var url = URL.createObjectURL(bum);
        var a = document.createElement('a');
        a.href = url;
        a.download = String(it.title || '물건표').replace(/[\\/:*?"<>|]/g, '').slice(0, 26) + '_물건표.png';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { try { URL.revokeObjectURL(url) } catch (e) { } }, 6000);
        toast('물건표 이미지를 저장했습니다 — 카톡·문자로 그대로 보내세요', 3600);
      }, 'image/png');
    });
  }

  /* 주변 실거래가 — 자동 채우기 */
  function txHtml(it) {
    if (it.tx && it.tx.length) {
      return '<div class="txlist">' + it.tx.map(function (r) {
        return '<div class="txrow"><b>' + esc(r.jibun || r.addr || '주변') + '</b>'
          + '<span>' + esc(r.area || '') + ' · ' + esc(r.ym || '') + '</span>'
          + '<em>' + (r.amount ? money(r.amount) : esc(r.amt || '')) + '</em></div>';
      }).join('') + '</div>'
        + '<p class="tiny">실거래가 참고 자료 · 같은 읍·면·동 최근 거래</p>';
    }
    if (it.txSt === 'loading') return '<p class="dim">실거래가를 불러오는 중…</p>';
    if (it.txSt === 'nokey') {
      return '<div class="block"><p class="dim">실거래가 자동 조회는 공공데이터 인증키가 있어야 합니다. 한 번만 넣어 두면 이 기기에서 계속 자동으로 채웁니다.</p>'
        + '<div class="keyrow"><input id="txKey" type="text" placeholder="인증키(일반)" autocomplete="off"><button class="btn sm" id="txKeySave">넣기</button></div>'
        + '<p class="tiny" style="text-align:left">실거래가 자료를 받으려면 인증키가 필요합니다</p></div>';
    }
    if (it.txSt === 'fail') {
      return '<p class="dim">' + esc(it.txMsg || '실거래가를 받지 못했습니다.') + ' · <a class="lnk" href="https://rt.molit.go.kr/" target="_blank" rel="noopener">실거래가 열기</a></p>';
    }
    return '<p class="dim">해당 지번을 먼저 찾고, 없으면 같은 읍·면·동의 최근 5건을 채웁니다.</p>'
      + '<button class="btn sm" id="txGo">실거래가 자동 채우기</button>';
  }
  function loadTx(it) {
    if (it.txSt === 'loading') return;
    if (it.tx && it.tx.length) return;
    if (!g.KTS_TX) return;
    if (!KTS_TX.key()) {
      it.txSt = 'nokey';
      var b = $('#txBody'); if (b) { b.innerHTML = txHtml(it); bindTx(it); }
      return;
    }
    if (!it.pnu) {
      it.txSt = 'fail'; it.txMsg = '필지(PNU)를 먼저 확인해야 합니다. 주소를 넣고 4대 공부를 불러와 주세요.';
      var b2 = $('#txBody'); if (b2) { b2.innerHTML = txHtml(it); bindTx(it); }
      return;
    }
    it.txSt = 'loading';
    var b3 = $('#txBody'); if (b3) { b3.innerHTML = txHtml(it); }
    KTS_TX.nearby({ pnu: it.pnu, addr: it.addr, jibun: it.jibun, kind: it.kind }, function (r) {
      if (r.ok) { it.tx = r.items; it.txSt = 'ok'; }
      else if (r.why === 'nokey') it.txSt = 'nokey';
      else if (r.why === 'badkey') { it.txSt = 'fail'; it.txMsg = '인증키가 이 서비스에 등록되어 있지 않습니다'; }
      else { it.txSt = 'fail'; it.txMsg = '주변 실거래를 찾지 못했습니다'; }
      save();
      var b4 = $('#txBody'); if (b4) { b4.innerHTML = txHtml(it); bindTx(it); }
      var st = $('#txSt'); if (st) st.textContent = it.tx ? it.tx.length + '건' : '직접 확인';
    });
  }
  function bindTx(it) {
    var g2 = $('#txGo');
    if (g2) g2.addEventListener('click', function () { loadTx(it); });
    var ks = $('#txKeySave');
    if (ks) ks.addEventListener('click', function () {
      var v = ($('#txKey') && $('#txKey').value || '').trim();
      if (!v) { toast('인증키를 붙여넣어 주세요'); return; }
      KTS_TX.setKey(v); it.txSt = ''; loadTx(it);
    });
  }

  /* 권리·입지 블록 */
  function rightHtml(it, gb) {
    var chk = ['등기부등본 갑구(소유권)·을구(근저당·가압류)', '토지대장·건축물대장 확인', '국세·지방세 완납증명'];
    if (['답', '농지', '과수원'].indexOf(it.kind) >= 0) chk.push('농지취득자격증명, 농지전용 여부');
    if (it.kind === '임야') chk.push('산지관리법 산지전용·입목 확인');
    if (['대지', '주택', '상가', '공장', '창고'].indexOf(it.kind) >= 0) chk.push('건축물대장 용도·위반건축물·사용승인');
    if (useNames(gb).some(function (u) { return /토지거래/.test(u) })) chk.push('토지거래허가구역 — 허가 필요');
    return '<div class="block"><ul class="chk">' + chk.map(function (c) { return '<li>' + esc(c) + '</li>' }).join('') + '</ul>'
      + '<a class="btn sm ghost" href="https://www.iros.go.kr/" target="_blank" rel="noopener">인터넷등기소 열기</a></div>';
  }
  function locHtml(it, gb, zone) {
    var ch = gb.char || {};
    var pos = [];
    if (ch.roadSideCodeNm) pos.push('도로접면 ' + ch.roadSideCodeNm);
    if (ch.tpgrphHgCodeNm) pos.push('경사 ' + ch.tpgrphHgCodeNm);
    if (ch.tpgrphFrmCodeNm) pos.push('형상 ' + ch.tpgrphFrmCodeNm);
    if (ch.ladUseSittnNm) pos.push('이용상황 ' + ch.ladUseSittnNm);
    if (zone) pos.push('용도지역 ' + zone + (ZONE[zone] ? ' (건폐 ' + ZONE[zone][0] + '%·용적 ' + ZONE[zone][1] + '%)' : ''));
    var out = '<div class="block">';
    out += pos.length ? '<ul>' + pos.map(function (p) { return '<li>' + esc(p) + '</li>' }).join('') + '</ul>'
      : '<p class="dim">4대 공부를 불러오면 도로·경사·용도지역이 채워집니다.</p>';
    out += '<a class="btn sm ghost" href="https://www.eum.go.kr/web/am/amMain.jsp" target="_blank" rel="noopener">토지이음 열기</a></div>';
    return out;
  }

  function gbLabel(it) {
    if (it.gbSt === 'loading') return '<i class="dot wait"></i> 불러오는 중';
    if (it.gbSt === 'ok') return '<i class="dot ok"></i> 자동 첨부됨';
    if (it.gbSt === 'notfound' || it.gbSt === 'NOT_FOUND') return '<i class="dot warn"></i> 주소 확인 필요';
    if (it.gbSt === 'noaddr') return '<i class="dot warn"></i> 주소 필요';
    if (it.gbSt === 'err') return '<i class="dot warn"></i> 다시 시도';
    if (it.gbSt === 'engine') return '<i class="dot warn"></i> 조회 모듈 없음';
    return '<i class="dot"></i> 대기';
  }
  /* 실패·미조회는 빈칸이 아니라 상태값으로 — 「확인 중」으로 영원히 두지 않는다 */
  function gbHint(it) {
    if (g.KTS_PARCEL) return KTS_PARCEL.shortStatus(it.gbSt);
    return it.gbSt === 'loading' ? '불러오는 중' : '';
  }

  function gongbuTiles(it, gb, jiga, zone) {
    var T = [];
    var hint = gbHint(it) || (it.gbSt === 'ok' ? '정보 없음' : '확인 중');
    /* 토지대장 */
    var ch = gb.char || {}, toji = gb.toji || {};
    var jimok = ch.lndcgrCodeNm || toji.lndcgrCodeNm || '';
    var area = it.areaM2 || (ch.lndpclAr ? +ch.lndpclAr : null);
    T.push({
      n: '토지', ok: !!(jimok || area),
      l1: jimok ? jimok + (area ? ' ' + num(area, 1) + '㎡' : '') : (area ? num(area, 1) + '㎡' : hint),
      l2: ch.ladUseSittnNm ? '이용상황 ' + ch.ladUseSittnNm : (toji.jimok || '')
    });
    /* 건축물대장 */
    var b = gb.bld || {};
    var bOK = b.st === 'OK' && b.items && b.items.length;
    var bTxt, bSub = '';
    if (bOK) {
      bTxt = b.items[0].mainPurpsCdNm || '건축물 있음';
      bSub = b.items[0].platArea ? '대지 ' + num(b.items[0].platArea, 1) + '㎡' : '';
    } else if (b.st === 'EMPTY') {
      bTxt = '건축물 없음';
      if (it.kind === '대지') bSub = '나대지';
    } else if (b.st === 'NOKEY') {
      bTxt = '인증키 필요'; bSub = '4대 공부 원문에서 확인';
    } else if (b.st === 'loading' || it.gbSt === 'loading') {
      bTxt = '확인 중';
    } else if (b.st === 'NET' || b.st === 'BADJSON' || b.st === 'KEYERR' || b.st === 'ERR') {
      bTxt = '지금 확인 불가'; bSub = '건축HUB 응답 없음';
    } else {
      bTxt = hint; bSub = '';
    }
    T.push({ n: '건축물', ok: bOK, l1: bTxt, l2: bSub });
    /* 지적 */
    T.push({
      n: '지적', ok: !!it.pnu,
      l1: it.jibun ? '지번 ' + it.jibun : (it.pnu ? '필지 확인됨' : hint),
      l2: it.pnu ? 'PNU ' + it.pnu : ''
    });
    /* 이용계획 */
    var uses = useNames(gb);
    T.push({
      n: '이용계획', ok: uses.length > 0 || !!zone,
      l1: zone || hint,
      l2: uses.filter(function (u) { return u !== zone }).slice(0, 2).join(' · ')
    });
    /* 공시지가 — 값이 없어도 칸을 비우지 않고 상태를 적는다 */
    T.push({
      n: '공시지가', ok: !!jiga,
      l1: jiga ? num(jiga) + '원/㎡' : hint,
      l2: jiga ? ((gb.price && gb.price.stdrYear ? gb.price.stdrYear + '년 기준' : '') + (area ? ' · ' + money(Math.round(jiga * area)) : '')) : ''
    });
    return T.map(function (t) {
      return '<div class="gtile' + (t.ok ? ' ok' : '') + '"><span>' + t.n + (t.ok ? ' <i>✓</i>' : '') + '</span><b>' + esc(t.l1 || '—') + '</b><em>' + esc(t.l2 || '') + '</em></div>';
    }).join('');
  }

  function autoBlocks(it, gb, jiga, zone) {
    var out = '';

    /* 실거래가 */
    var ref = jiga && it.areaM2 ? Math.round(jiga * it.areaM2) : null;
    out += '<div class="block"><h3>실거래가</h3>';
    out += '<ul>';
    if (ref) out += '<li>공시지가 기준 환산 <b>' + money(ref) + '</b> (' + num(jiga) + '원/㎡ × ' + num(it.areaM2, 1) + '㎡)</li>';
    out += '<li>최근 실거래는 국토부 실거래가 공개시스템에서 주소로 확인합니다.</li>';
    out += '</ul><div class="row2"><a class="btn sm ghost" href="https://rt.molit.go.kr/" target="_blank" rel="noopener">실거래가 열기</a>'
      + '<button class="btn sm ghost" id="btnCopyAddr2">주소 복사</button></div></div>';

    /* 입지조건 */
    var ch = gb.char || {};
    var pos = [];
    if (ch.roadSideCodeNm) pos.push('도로접면 ' + ch.roadSideCodeNm);
    if (ch.tpgrphHgCodeNm) pos.push('경사 ' + ch.tpgrphHgCodeNm);
    if (ch.tpgrphFrmCodeNm) pos.push('형상 ' + ch.tpgrphFrmCodeNm);
    if (ch.ladUseSittnNm) pos.push('이용상황 ' + ch.ladUseSittnNm);
    if (zone) pos.push('용도지역 ' + zone);
    out += '<div class="block"><h3>입지조건</h3>';
    out += pos.length ? '<ul>' + pos.map(function (p) { return '<li>' + esc(p) + '</li>' }).join('') + '</ul>'
      : '<p class="dim">4대 공부를 불러오면 도로·경사·용도지역이 자동으로 채워집니다.</p>';
    out += '</div>';

    /* 권리분석 */
    var chk = ['등기부등본 갑구(소유권)·을구(근저당·가압류)', '토지대장·건축물대장 확인', '국세·지방세 완납증명'];
    if (['답', '농지', '과수원'].indexOf(it.kind) >= 0) chk.push('농지취득자격증명, 농지전용 여부');
    if (it.kind === '임야') chk.push('산지관리법 산지전용·입목 확인');
    if (['대지', '주택', '상가', '공장', '창고'].indexOf(it.kind) >= 0) chk.push('건축물대장 용도·위반건축물·사용승인');
    if (it.kind === '상가') chk.push('상가임대차(권리금·시설비) 확인');
    if (useNames(gb).some(function (u) { return /토지거래/.test(u) })) chk.push('토지거래허가구역 — 허가 필요');
    out += '<div class="block"><h3>권리분석 <i class="hint">체크리스트</i></h3><ul class="chk">'
      + chk.map(function (c) { return '<li>' + esc(c) + '</li>' }).join('') + '</ul>'
      + '<a class="btn sm ghost" href="https://www.iros.go.kr/" target="_blank" rel="noopener">인터넷등기소 열기</a></div>';

    /* 개발정보 */
    out += '<div class="block"><h3>개발정보</h3><ul>';
    if (zone && ZONE[zone]) out += '<li>' + esc(zone) + ' — 건폐율 ' + ZONE[zone][0] + '% 이하 · 용적률 ' + ZONE[zone][1] + '% 이하 (국토계획법 시행령 기준)</li>';
    else if (zone) out += '<li>' + esc(zone) + ' — 세부 행위제한은 토지이음에서 확인</li>';
    var regs = useNames(gb).filter(function (u) { return /지구|구역|보호/.test(u) });
    if (regs.length) out += '<li>규제: ' + esc(regs.slice(0, 4).join(', ')) + '</li>';
    if (!zone && !regs.length) out += '<li class="dim">이용계획을 불러오면 개발 제한이 채워집니다.</li>';
    out += '</ul><a class="btn sm ghost" href="https://www.eum.go.kr/web/am/amMain.jsp" target="_blank" rel="noopener">토지이음 열기</a></div>';

    /* 매가 기준 장점 */
    var good = [];
    if (it.price && it.areaP) good.push('평당 ' + money(pyPrice(it)) + ' — 같은 지역 평당 시세와 바로 비교됩니다');
    if (jiga && it.price && it.areaM2) {
      var ratio = it.price / (jiga * it.areaM2);
      good.push('공시지가 대비 ' + (Math.round(ratio * 10) / 10) + '배 (공시지가 ' + num(jiga) + '원/㎡ 기준)');
    }
    if (ch.roadSideCodeNm) good.push('도로접면 ' + ch.roadSideCodeNm + (ch.tpgrphHgCodeNm ? ' · ' + ch.tpgrphHgCodeNm : ''));
    if (zone) good.push(zone + ' — ' + (ZONE[zone] ? '건폐율 ' + ZONE[zone][0] + '%까지' : '용도 확인됨'));
    if (!good.length) good.push('가격·면적을 넣으면 평당 단가와 공시지가 배율이 자동으로 계산됩니다');
    out += '<div class="block good"><h3>매가 기준 장점</h3><ul>'
      + good.slice(0, 4).map(function (x) { return '<li>' + esc(x) + '</li>' }).join('') + '</ul>'
      + '<p class="tiny">조회값으로 자동 정리한 문장입니다. 최종 매가 판단은 사장님 확인이 필요합니다.</p></div>';

    setTimeout(function () {
      var b2 = $('#btnCopyAddr2');
      if (b2) b2.addEventListener('click', function () {
        if (navigator.clipboard) navigator.clipboard.writeText(it.addr || '').then(function () { toast('주소를 복사했습니다'); });
      });
    }, 0);
    return out;
  }

  function erow(id, label, val, ph) {
    return '<label class="fl"><span>' + label + '</span>'
      + '<input id="' + id + '" type="text" value="' + esc(val == null ? '' : val) + '" placeholder="' + esc(ph || '') + '" autocomplete="off"></label>';
  }
  function editBlock(it) {
    var sec = it.sections || {};
    function sw(k, label, on) {
      return '<label class="swrow"><span>' + label + '</span><input type="checkbox" id="e-sec-' + k + '"' + (on ? ' checked' : '') + '><i></i></label>';
    }
    return '<div class="block edit"><h3>매물 고치기</h3>'
      + erow('e-title', '제목', it.title, '예) 임야 1,200평 · 북면')
      + erow('e-addr', '소재지', it.addr, '예) 경기도 가평군 북면 목동리 271')
      + '<div class="two">'
      + erow('e-m2', '대지(㎡)', it.landM2 || it.areaM2 || '', '예) 3967')
      + erow('e-build', '건물(㎡)', it.buildM2 || '', '예) 266')
      + '</div>'
      + '<div class="two">'
      + erow('e-floor', '층수', it.floor || '', '예) 5')
      + erow('e-price', '매매가(만원)', it.price ? Math.round(it.price / 1e4) : '', '예) 38000')
      + '</div>'
      + '<div class="two">'
      + erow('e-loan', '융자 승계(만원)', it.loan ? Math.round(it.loan / 1e4) : '', '예) 15000')
      + erow('e-residual', '잔가(만원)', it.residual ? Math.round(it.residual / 1e4) : '', '비우면 자동')
      + '</div>'
      + '<div class="two">'
      + erow('e-exchange', '교환가(만원)', it.exchange ? Math.round(it.exchange / 1e4) : '', '예) 40000')
      + erow('e-appraisal', '감정가(만원)', it.appraisal ? Math.round(it.appraisal / 1e4) : '', '예) 45000')
      + '</div>'
      /* 382번 — 임대차를 손으로 넣는 칸이 없었다. 총액 + 층별(줄바꿈) 둘 다 받는다 */
      + '<div class="two">'
      + erow('e-deposit', '보증금 총액(만원)', it.deposit ? Math.round(it.deposit / 1e4) : '', '예) 12600')
      + erow('e-monthly', '월세 총액(만원)', it.monthly ? Math.round(it.monthly / 1e4) : '', '예) 305')
      + '</div>'
      + '<label class="fl ta"><span>층별 임대차 (줄바꿈으로 한 줄에 한 실)</span><textarea id="e-lease" placeholder="1층 상가 1호 500/30&#10;201호 500/35&#10;203호 전세 6,000">' + esc(leaseEditText(it)) + '</textarea></label>'
      + erow('e-tags', '특징 (쉼표로 구분)', (it.tags || []).join(', '), '예) 도로접, 평지')
      + '<div class="sec-toggles"><b>물건표에 넣기</b>'
      + sw('right', '권리분석', sec.right === 1)
      + sw('tx', '주변 실거래', sec.tx !== 0)
      + sw('appraisal', '감정가', sec.appraisal === 1)
      + '</div>'
      + '<div class="row2"><button class="btn sm main" id="edSave">저장</button>'
      + '<button class="btn sm" id="edCancel">취소</button></div>'
      + '<p class="tiny" style="text-align:left;margin-top:8px">주소를 고치면 4대 공부·지적항공도를 새로 받습니다.</p></div>';
  }
  /* 382번 — 층별 임대차 글을 줄 단위로 읽는다 (예: 201호 500/35 · 203호 전세 6,000) */
  function parseLeaseLines(txt) {
    var out = [];
    String(txt || '').split(/\n+/).forEach(function (ln) {
      var s = String(ln).replace(/\s+/g, ' ').trim();
      if (!s) return;
      var m = s.match(/^(.*?)\s*(\d[\d,]*)\s*(?:만)?\s*\/\s*-?\s*(\d[\d,]*)?\s*(?:만)?$/);
      if (m) { out.push({ room: m[1].replace(/[·:]+$/, '').trim() || '—', deposit: parseFloat(m[2].replace(/,/g, '')), rent: m[3] ? parseFloat(m[3].replace(/,/g, '')) : 0 }); return; }
      var mj = s.match(/^(.*?)\s*전세\s*(\d[\d,]*)\s*(?:만)?$/);
      if (mj) out.push({ room: mj[1].trim() || '—', deposit: parseFloat(mj[2].replace(/,/g, '')), rent: 0, jeonse: 1 });
    });
    return out;
  }
  function leaseEditText(it) {
    if (it.leaseText) return it.leaseText;
    if (Array.isArray(it.leases) && it.leases.length) {
      return it.leases.map(function (l) {
        var d = l.deposit != null ? (l.deposit > 1e6 ? Math.round(l.deposit / 1e4) : l.deposit) : 0;
        var r = l.rent != null ? (l.rent > 1e5 ? Math.round(l.rent / 1e4) : l.rent) : 0;
        return (l.room || '') + ' ' + d + '/' + r;
      }).join('\n');
    }
    return '';
  }
  function saveEdit(it) {
    var v = function (id) { var el = $('#' + id); return el ? el.value : ''; };
    var man = function (id) {
      var n = parseFloat(String(v(id)).replace(/[^\d.]/g, ''));
      return (isFinite(n) && n > 0) ? Math.round(n) * 10000 : null;
    };
    var addr = v('e-addr').trim();
    var m2 = parseFloat(String(v('e-m2')).replace(/[^\d.]/g, ''));
    var b2 = parseFloat(String(v('e-build')).replace(/[^\d.]/g, ''));
    var fl = parseInt(String(v('e-floor')).replace(/[^\d]/g, ''), 10);
    it.title = v('e-title').trim() || it.title;
    if (addr !== it.addr) {
      it.addr = addr; it.gb = null; it.lat = null; it.lon = null; it.pnu = ''; it.jibun = ''; it.gbSt = 'none';
      delete fullQ[it.id]; delete fullTried[it.id]; delete geoQ[it.id]; delete terrCache[it.id];
    }
    it.areaM2 = (isFinite(m2) && m2 > 0) ? m2 : null;
    it.areaP = it.areaM2 ? Math.round(it.areaM2 / 3.305785) : null;
    it.landM2 = it.areaM2;
    it.buildM2 = (isFinite(b2) && b2 > 0) ? b2 : null;
    it.floor = (isFinite(fl) && fl > 0) ? fl : null;
    it.price = man('e-price');
    it.loan = man('e-loan');
    it.residual = man('e-residual');
    it.exchange = man('e-exchange');
    it.appraisal = man('e-appraisal');
    /* 382번 — 임대차 총액·층별 내역 저장 (층별이 있으면 합계로 총액을 다시 계산) */
    it.deposit = man('e-deposit');
    it.monthly = man('e-monthly');
    if ($('#e-lease')) {
      var lt = $('#e-lease').value;
      it.leaseText = lt;
      var lrows = parseLeaseLines(lt);
      if (lrows.length) {
        var sd = 0, sr = 0;
        lrows.forEach(function (r) { sd += r.deposit || 0; sr += r.rent || 0; });
        it.deposit = sd * 1e4; it.monthly = sr * 1e4;
      }
      delete it.leases;
    }
    it.tags = String(v('e-tags')).split(/[,\s]+/).filter(Boolean);
    it.sections = {
      right: ($('e-sec-right') && $('e-sec-right').checked) ? 1 : 0,
      tx: ($('e-sec-tx') && $('e-sec-tx').checked) ? 1 : 0,
      appraisal: ($('e-sec-appraisal') && $('e-sec-appraisal').checked) ? 1 : 0
    };
    editing = null; save(); render();
    g.dispatchEvent(new Event('kts:bc-changed'));
    if (!it.gb && it.addr) ensureFull(it);
    toast('고쳤습니다');
  }

  function shareItem(it) {
    var pr = priceOf(it);
    var url = '';
    /* 짧은 주소가 있으면 그 번호의 물건표로 (손님 폰에서도 열린다). 302수리C — 이름 주소가 먼저 */
    var base = shortBase();
    if (base) {
      var star = S.items.filter(function (x) { return x.starred }).sort(function (a, b) { return b.createdAt - a.createdAt });
      var idx = star.map(function (x) { return x.id }).indexOf(it.id);
      if (idx >= 0) url = base + '?i=' + idx;
    }
    if (!url) {
      var code = posterModelCode(it);
      url = code ? (location.origin + '/listing/poster.html?m=' + code + '&g=1') : posterUrl(it.id, true);
    }
    var text = (it.title || '') + ' · ' + pr.label + ' ' + pr.text + '\n' + (it.addr || '');
    if (shareOnce(it.title, text, url)) return;
    if (navigator.clipboard) navigator.clipboard.writeText(text + '\n' + url).then(function () { toast('매물 주소를 복사했습니다'); });
  }

  /* ---------------- 사진 ---------------- */
  function pickPhoto(it) {
    var inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0];
      if (!f) return;
      compress(f, function (data) {
        it.photos = (it.photos || []).concat([data]).slice(0, 3);
        save(); viewDetail(it.id); toast('사진을 넣었습니다');
      });
    });
    inp.click();
  }

  function compress(file, cb, maxW, q) {
    var r = new FileReader();
    r.onload = function () {
      var img = new Image();
      img.onload = function () {
        var w = maxW || 900, h = Math.round(img.height * (w / img.width));
        if (img.width < w) { w = img.width; h = img.height; }
        var c = document.createElement('canvas'); c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        var data = r.result;
        try { data = c.toDataURL('image/jpeg', q || 0.7); } catch (e) { }
        /* 2026-12-02 대표님 지시 — 물건표 사진은 자동 크롭 없이 원본 그대로 */
        cb(data);
      };
      img.onerror = function () { cb(r.result) };
      img.src = r.result;
    };
    r.readAsDataURL(file);
  }

  /* ---------------- 요금 ---------------- */
  function viewPrice() {
    var h = '';
    h += '<div class="page-h"><b>요금</b><span>부가세 별도</span></div>';
    h += '<div class="price-card free"><div class="pc-h"><b>무료</b><i>단건 제작</i></div>'
      + '<ul><li>문자 → 물건표 만들기 무제한</li><li>4대 공부 조회</li><li>매물장 저장(이 기기)</li><li>전자명함 1개</li></ul></div>';
    h += '<div class="price-card"><div class="pc-h"><b>심플</b><i>월 9,000원</i></div>'
      + '<div class="pc-sub">결제 9,900원 · 부가세 별도</div>'
      + '<ul><li>문자 → 매물장 자동 정리</li><li>전자명함 = 내 개인 홈페이지</li><li>바탕화면 아이콘 설치</li><li>새 매물 알림 배지</li></ul></div>';
    h += '<div class="price-card pro"><div class="pc-h"><b>프로</b><i>월 30,000원</i></div>'
      + '<div class="pc-sub">결제 33,000원 · 부가세 별도</div>'
      + '<ul><li>AI 비서 자동 응대</li><li>손님 관심 알림(어떤 매물을 몇 번 봤는지)</li><li>매물장 맞춤 세팅</li><li>홍보글·포스터 묶음</li></ul>'
      + '<button class="btn main wide2" id="btnPro">프로 신청 문구 복사</button></div>';
    h += '<div class="note">맞춤형 세팅 — 사장님 스타일에 맞춰 개인 홈페이지·전용 앱을 세팅해 드립니다. 단건 제작은 계속 무료입니다.</div>';
    h += '<a class="wide ghost" href="../" >KTS 원클릭 다른 도구 보기</a>';
    $('#v-price').innerHTML = h;
    $('#btnPro').addEventListener('click', function () {
      var me = S.me || {};
      var body = '[전자명함 프로 신청]\n이름: ' + (me.name || '') + '\n연락처: ' + (me.phone || '') + '\n플랜: 프로 월 30,000원(부가세 별도)';
      if (navigator.clipboard) navigator.clipboard.writeText(body).then(function () { toast('신청 문구를 복사했습니다 — KTS 원클릭으로 보내 주세요', 3400); });
      else toast('신청: ' + body, 4200);
    });
  }

  /* ---------------- 명함 세팅 ---------------- */
  function viewSetup() {
    var me = S.me || {};
    var cur = { photo: me.photo || '' };
    var h = '';
    h += '<div class="page-h"><b>' + (S.me ? '명함 고치기' : '내 명함 만들기') + '</b><span>사진 · 10초</span></div>';

    /* 프로필 사진 */
    h += '<div class="photobox">';
    h += '<div class="pv" id="mePv">' + (cur.photo
      ? '<img src="' + esc(cur.photo) + '" alt="프로필 사진">'
      : '<b>' + esc((me.name || '?').slice(0, 1)) + '</b>') + '</div>';
    h += '<div class="pbtns">'
      + '<button class="btn sm main" id="btnPickMe" type="button">내 사진 넣기</button>'
      + '<button class="btn sm" id="btnSampleMe" type="button">예시 사진</button>'
      + '<button class="btn sm ghost" id="btnClearMe" type="button">지우기</button>'
      + '<em>얼굴이 잘 보이는 세로 사진이 명함에 가장 잘 어울립니다.</em>'
      + '</div></div>';

    h += '<div class="form">';
    h += field('org', '상호 (회사·사무소 이름)', me.org, '예) KTS 원클릭 공인중개사');
    h += field('title', '직책', me.title, '예) 대표');
    h += field('name', '이름', me.name, '예) 김태수');
    h += '<div class="two-col">' + field('phone', '전화번호', me.phone, '010-0000-0000', 'tel')
      + field('fax', '팩스 (선택)', me.fax, '02-000-0000', 'tel') + '</div>';
    h += field('email', '이메일 (선택)', me.email, 'name@example.com', 'email');
    h += field('bizAddr', '사무실 주소 (선택)', me.bizAddr, '예) 경기 가평군 조종면 …');
    h += field('field', '전문 분야 (배지)', me.field, '예) 교환·급매물 전문');
    h += field('strength', '핵심 장점 한 줄', me.strength, '예) 급매 3건 · 평당 시세 즉시 비교');
    h += field('intro', '상태메시지 · 인삿말', me.intro, '예) 가평·남양주 토지와 전원주택 — 문자 주시면 5초 만에 물건표로 보내 드립니다.');
    h += field('kakao', '카톡 ID나 오픈채팅 주소 (선택)', me.kakao, '예) open.kakao.com/o/abcd');
    h += '</div>';

    /* 309번 — 명함 카드에서 QR(바코드)을 없앴으므로 QR 격·미리보기 칸도 함께 걷어냈다.
       저장에 쓰는 격(style)·도장모양(stamp) 값은 그대로 남겨 둔다. */
    var previewShape = sealShape();
    var previewStyle = (me.style === 'gov' || me.style === 'photo') ? me.style : 'plain';

    h += '<button class="big" id="btnSaveMe">저장</button>';
    if (!S.me) h += '<button class="btn ghost wide2" id="btnDemoMe">예시로 채우고 둘러보기</button>';
    $('#v-setup').innerHTML = h;

    function paintPv() {
      $('#mePv').innerHTML = cur.photo
        ? '<img src="' + esc(cur.photo) + '" alt="프로필 사진">'
        : '<b>' + esc((($('#f-name') && $('#f-name').value) || me.name || '?').slice(0, 1)) + '</b>';
    }
    $('#btnPickMe').addEventListener('click', function () {
      var inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'image/*';
      inp.addEventListener('change', function () {
        var f = inp.files && inp.files[0];
        if (!f) return;
        compress(f, function (data) {
          cur.photo = data; paintPv(); toast('사진을 넣었습니다 — 저장을 눌러 주세요');
        }, 320, 0.82);
      });
      inp.click();
    });
    $('#btnSampleMe').addEventListener('click', function () {
      cur.photo = 'img/sample_person.jpg'; paintPv();
      toast('예시 인물 사진입니다 — 「내 사진 넣기」로 바꿔 주세요');
    });
    $('#btnClearMe').addEventListener('click', function () {
      cur.photo = ''; paintPv(); toast('사진을 지웠습니다 — 이름 첫 글자로 표시됩니다');
    });

    /* QR 미리보기 — 309번에 명함 QR을 없애 함께 걷어냈다 */
    $('#btnSaveMe').addEventListener('click', function () {
      var name = ($('#f-name').value || '').trim();
      if (!name) { toast('이름을 넣어 주세요'); $('#f-name').focus(); return; }
      var org = ($('#f-org').value || '').trim();
      var title = ($('#f-title') ? $('#f-title').value || '' : '').trim();
      S.me = {
        name: name,
        org: org,
        title: title,
        phone: ($('#f-phone').value || '').trim(),
        fax: ($('#f-fax') ? $('#f-fax').value || '' : '').trim(),
        email: ($('#f-email') ? $('#f-email').value || '' : '').trim(),
        bizAddr: ($('#f-bizAddr') ? $('#f-bizAddr').value || '' : '').trim(),
        field: ($('#f-field').value || '').trim(),
        strength: ($('#f-strength').value || '').trim(),
        intro: ($('#f-intro').value || '').trim(),
        kakao: g.KTS_PARSE ? KTS_PARSE.normUrl($('#f-kakao').value || '') : ($('#f-kakao').value || '').trim(),
        photo: cur.photo || '',
        stamp: previewShape,
        style: previewStyle,
        qrKind: 'url',
        shortNo: (S.me && S.me.shortNo) || 0,
        slug: (S.me && S.me.slug) || '',
        shortUrl: (S.me && S.me.shortUrl) || ''
      };
      save(); toast('저장했습니다 — 매물장·물건표·계약서에도 같이 반영됩니다');
      go(LS.get(K.shared, '') ? '#/new' : '#/card');
    });
    var bd = $('#btnDemoMe');
    if (bd) bd.addEventListener('click', function () {
      S.me = {
        name: '김태수', org: 'KTS 원클릭 공인중개사', title: '대표', phone: '010-2002-2899',
        fax: '031-585-0000', email: 'kts@autooneclick.com', bizAddr: '경기 가평군 조종면 신하리 162-9',
        field: '교환·급매물 전문', strength: '급매 3건 · 평당 시세 즉시 비교',
        intro: '가평·남양주 토지와 전원주택 — 문자 주시면 5초 만에 물건표로 보내 드립니다.',
        kakao: '', photo: 'img/sample_person.jpg'
      };
      seedDemo(); save(); go('#/card');
    });
  }
  function field(id, label, val, ph, type) {
    return '<label class="fl"><span>' + label + '</span>'
      + '<input id="f-' + id + '" type="' + (type || 'text') + '" value="' + esc(val || '') + '" placeholder="' + esc(ph || '') + '" autocomplete="off"></label>';
  }

  /* ---------------- AI 비서 시트 ---------------- */
  function openAI(it) {
    var sheet = $('#sheet');
    sheet.classList.add('on');
    document.body.style.overflow = 'hidden';
    $('#aiTitle').textContent = (S.me ? S.me.name + ' ' : '') + 'AI 영업 비서';
    g.KTS_AI.open({
      item: it, items: S.items, me: S.me,
      openItem: function (id) { closeSheet(); go('#/item/' + id); },
      saveInquiry: function (q, kind) {
        var list = LS.get(K.inq, []);
        list.unshift({ id: 'q' + Date.now(), at: Date.now(), read: false, itemId: q.itemId, itemTitle: q.itemTitle, text: q.text, kind: kind });
        LS.set(K.inq, list.slice(0, 50));
        updateBadge();
      }
    });
  }
  function closeSheet() { $('#sheet').classList.remove('on'); document.body.style.overflow = ''; }

  /* ---------------- 문의함 ---------------- */
  function inbox() { return LS.get(K.inq, []); }
  function unreadCount() {
    return inbox().filter(function (q) { return !q.read }).length;
  }
  function openInbox() {
    var list = inbox();
    var h = '<div class="sheet-h"><b>받은 문의 ' + list.length + '</b><button class="icob" id="ibX">✕</button></div>';
    if (!list.length) h += '<div class="empty" style="margin:12px 0">아직 받은 문의가 없습니다.<br>손님이 AI 비서로 요구를 전달하면 여기에 쌓입니다.</div>';
    h += '<div class="inbox">' + list.map(function (q) {
      return '<div class="iq"><b>' + esc(q.itemTitle || '매물') + '</b><pre>' + esc(q.text) + '</pre><span>' + ago(q.at) + '</span></div>';
    }).join('') + '</div>';
    $('#sheet').classList.add('on');
    document.body.style.overflow = 'hidden';
    $('#aiTitle').textContent = '문의함';
    var log = $('#aiLog'); log.innerHTML = h;
    $('#aiChips').innerHTML = ''; $('#aiInput').hidden = true;
    var x = $('#ibX'); if (x) x.addEventListener('click', closeSheet);
    var list2 = inbox(); list2.forEach(function (q) { q.read = true }); LS.set(K.inq, list2);
    updateBadge();
  }

  /* ---------------- 배지 ---------------- */
  function updateBadge() {
    var unread = unreadCount();
    var seen = LS.get(K.seen, 0) || 0;
    /* 손님 폰(처음 여는 사람)은 매물장이 비어 있다 — S.items 가 null 이라도 배지에서 터지지 않게 */
    var fresh = (S.items || []).filter(function (x) { return x.createdAt > seen }).length;
    var n = Math.max(unread, fresh);
    try {
      if ('setAppBadge' in navigator) {
        if (n > 0) navigator.setAppBadge(n).catch(function () { });
        else navigator.clearAppBadge().catch(function () { });
      }
    } catch (e) { }
  }

  /* ---------------- 설치(PWA) · 카톡 ---------------- */
  var ua = navigator.userAgent || '';
  var isKakao = /KAKAOTALK/i.test(ua) || /[?&]kakao=1/.test(location.search);
  var isIOS = /iPhone|iPad|iPod/i.test(ua);
  var isMobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  var isStandalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;

  function doInstall() {
    if (isStandalone) { toast('이미 바탕화면 아이콘으로 열려 있습니다'); return; }
    /* 카톡 인앱 브라우저는 홈 화면 추가가 아예 막힌다 — 안내만 띄우지 말고 크롬으로 바로 탈출 */
    if (isKakao && !isIOS) {
      toast('카톡 안에서는 설치가 막힙니다 — 크롬으로 엽니다', 2000);
      openChrome();
      return;
    }
    if (isKakao && isIOS) {
      toast('아이폰은 오른쪽 위 ⋯ → 「Safari로 열기」를 누른 뒤 홈 화면에 추가해 주세요', 5000);
      return;
    }
    if (installPrompt) {
      installPrompt.prompt();
      installPrompt.userChoice.then(function (c) {
        if (c.outcome === 'accepted') { installed = true; LS.set(K.inst, Date.now()); toast('바탕화면에 아이콘을 만들었습니다'); render(); }
        installPrompt = null;
      });
      return;
    }
    guideInstall();
  }

  function guideInstall() {
    var msg = isIOS
      ? 'Safari에서 열고 아래 공유(⬆︎) → 「홈 화면에 추가」를 누르면 아이콘이 생깁니다.'
      : '크롬에서 열고 오른쪽 위 ⋮ → 「홈 화면에 추가」를 누르면 아이콘이 생깁니다.';
    toast(msg, 5200);
  }

  function kakaoBar() {
    if (!isKakao || LS.get(K.kb, false)) return;
    var bar = document.createElement('div');
    bar.className = 'kakaobar';
    var txt = document.createElement('div');
    txt.innerHTML = '<b>카톡 안에서는 홈 화면 추가가 막힙니다</b><span>' +
      (isIOS ? 'Safari로 열기 → 공유 → 홈 화면에 추가' : '크롬으로 열면 아이콘·알림이 됩니다') + '</span>';
    bar.appendChild(txt);
    if (!isIOS) {
      var b = document.createElement('button');
      b.className = 'btn sm main';
      b.textContent = '크롬으로 열기';
      b.addEventListener('click', openChrome);
      bar.appendChild(b);
    }
    var x = document.createElement('button');
    x.className = 'kbx'; x.textContent = '✕';
    x.addEventListener('click', function () { LS.set(K.kb, true); bar.remove(); });
    bar.appendChild(x);
    document.getElementById('app').prepend(bar);
  }

  /* ---------------- 토스트 ---------------- */
  var toastT = null;
  function toast(msg, ms) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(function () { t.classList.remove('on') }, ms || 2600);
  }

  /* ---------------- [공유]로 들어온 문자 받기 ---------------- */
  /* 안드로이드에서 문자·카톡을 꾹 눌러 [공유 → 전자명함]을 고르면
     manifest 의 share_target 이 ?title=&text=&url= 로 이 앱을 연다. */
  function takeShared() {
    var q = String(location.search || '').replace(/^\?/, '');
    if (!q) return '';
    var p;
    try { p = new URLSearchParams(q) } catch (e) { return ''; }
    var title = (p.get('title') || '').trim();
    var text = (p.get('text') || '').trim();
    var url = (p.get('url') || '').trim();
    var body = (text || title || url || '').trim();
    if (!body) return '';
    /* 새로고침해도 다시 파싱하지 않게 주소의 공유값을 지운다 */
    try { history.replaceState(null, '', location.pathname + (location.hash || '')); } catch (e) { }
    return body.slice(0, 4000);
  }

  /* ---------------- 시작 ---------------- */
  function boot() {
    /* 검수용: ?reset=1 이면 이 기기의 매물장·명함을 비우고 처음부터 */
    if (/[?&]reset=1/.test(location.search)) {
      [K.me, K.items, K.plan, K.seen, K.inq, K.tip, K.inst].forEach(function (k) { try { localStorage.removeItem(k) } catch (e) { } });
      S.me = null; S.items = null; S.plan = 'free';
    }
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(function () { });
    }
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault(); installPrompt = e;
      var b = $('#btnInstall'); if (b) b.classList.add('ready');
    });
    window.addEventListener('appinstalled', function () {
      installed = true; LS.set(K.inst, Date.now());
      toast('바탕화면에 아이콘을 만들었습니다'); render();
    });
    window.addEventListener('hashchange', render);
    /* 직인 도장 QR 크게 보기 */
    if ($('#sealX')) $('#sealX').addEventListener('click', closeSeal);
    if ($('#sealSave')) $('#sealSave').addEventListener('click', saveSealImage);
    if ($('#sealShape')) $('#sealShape').addEventListener('click', cycleSealShape);
    if ($('#sealBox')) $('#sealBox').addEventListener('click', function (e) { if (e.target === this) closeSeal(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSeal(); });
    $('#aiX').addEventListener('click', closeSheet);
    $('#sheet').addEventListener('click', function (e) { if (e.target === $('#sheet')) closeSheet(); });
    if (isStandalone) installed = true;
    if (!S.items && !/^#\/g\//.test(location.hash || '')) seedDemo();

    /* PWA [공유](share_target) — 문자·카톡에서 공유하면 ?title=&text= 로 들어온다 */
    var shared = takeShared();
    if (shared) {
      LS.set(K.shared, shared);
      location.hash = S.me ? '#/new' : '#/setup';
      render();
      if (S.me) toast('공유한 문자를 물건표로 만드는 중입니다');
    } else if (LS.get(K.shared, '')) {
      /* 407번 — 수집기·공유가 저장소에 넣어 둔 문자도 앱을 열면 바로 처리한다(화면 묻지 않음) */
      location.hash = S.me ? '#/new' : '#/setup';
      render();
    }

    /* 357 — 검수용 예시(데모) 매물은 자동으로 지운다. 진짜 내 매물만 남는다 */
    if (S.items && S.items.length) {
      var kept = S.items.filter(function (x) { return !(x && (x.demo === 1 || /^demo\d*$/.test(String(x.id || '')))); });
      if (kept.length !== S.items.length) { S.items = kept; LS.set(K.items, S.items); }
    }
    if (!location.hash) location.hash = S.me ? '#/card' : '#/setup';
    render();
    kakaoBar();
    if (!S.me && !/^#\/g\//.test(location.hash || '')) go('#/setup');
  }

  g.KTS_APP = { go: go, state: S, cardPng: saveCardImage, chromeIntent: chromeIntentUrl,
    guestLink: guestLink, posterUrl: posterUrl, briefImage: briefImage, priceOf: priceOf };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
