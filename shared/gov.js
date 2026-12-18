/* =============================================================================
   KTS 원클릭 — 공공 API 공통 접속기 (034 · 2026-12-18)
   -----------------------------------------------------------------------------
   모든 페이지가 브이월드·공공데이터포털 주소를 이 한 곳에서 만든다.
   · 서버 함수: /api/gov-proxy — 키를 서버 환경변수(VWORLD_KEY·DATA_GO_KR_KEY)로 붙인다.
     함수는 oneclick-4ex.pages.dev 에서만 돈다(autooneclick.com 은 GitHub Pages) → BASE 규칙은
     listing/index.html 의 API_MAP 과 같다.
   · 공공데이터포털(건축HUB·실거래·상권): 서버에 키가 등록돼 있으면(?status=1 → dg:true) 프록시로,
     아직이면 아래 DG_FALLBACK 으로 직접 부른다. ★ 대표님이 DATA_GO_KR_KEY 를 등록·확인하면
     DG_FALLBACK 한 줄만 '' 로 비우면 저장소에서 이 키는 0건이 된다.
   · 브이월드: Cloudflare 서버 → api.vworld.kr 가 520/502 로 막혀 있다(2026-12-18 실측, 014·029 보고와 같음).
     그래서 지도·필지 조회는 브라우저에서 직접 부르고, 키는 '도메인 전용(autooneclick.com)' 키 하나를
     여기 한 곳에만 둔다. 서버 통로가 열리면(?status=1 → vw:true 이고 probe 통과) vw() 가 프록시로 바뀐다.
   · 손님 개인 키(localStorage)를 넣은 경우는 손대지 않고 그대로 직접 부른다.
   ============================================================================= */
(function (w) {
  'use strict';
  if (w.KTS_GOV) return;
  var BASE = /pages\.dev$/.test(w.location.hostname) ? '' : 'https://oneclick-4ex.pages.dev';
  var PROXY = BASE + '/api/gov-proxy';
  var VW_KEY = '0C4AD93D-75D2-447B-B533-C5ADDD4A5B2F';                       /* 브이월드 — autooneclick.com 도메인 전용 */
  var DG_FALLBACK = '0d89734b150bc7aa2fea54bfb25c64a1e5119fc2345dab1f047c39b84b810a3c';                  /* 공공데이터포털 — 서버 키 등록 전 임시. 등록 확인 뒤 '' */
  var KAKAO_KEY = '2f8d294507b9f6b2294bef46032ed3c9';   /* 카카오 주소검색 전용 — listing/gb2.js 와 같은 키(037 백업 조회) */
  var DOMAIN = 'autooneclick.com';
  var SK = 'kts_gov_status_v1';
  var st = null;
  try { st = JSON.parse(w.sessionStorage.getItem(SK) || 'null'); } catch (e) { st = null; }
  if (st && !(st.t > Date.now() - 10 * 60e3)) st = null;
  var ready = st ? Promise.resolve(st) : fetch(PROXY + '?status=1', { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : { vw: false, dg: false }; })
    .catch(function () { return { vw: false, dg: false }; })
    .then(function (j) { st = { vw: !!j.vw && !!j.vwOpen, dg: !!j.dg, t: Date.now() }; try { w.sessionStorage.setItem(SK, JSON.stringify(st)); } catch (e) {} return st; });
  /* 서버 통로가 허용하는 주소만 프록시로 보낸다(functions/api/gov-proxy.js ALLOW 와 같은 목록) */
  var DG_OK = /^https:\/\/apis\.data\.go\.kr\/(1613000\/BldRgstHubService\/getBr[A-Za-z]+|1613000\/RTMSDataSvc[A-Za-z0-9]+\/getRTMSDataSvc[A-Za-z0-9]+|B553077\/api\/open\/sdsc2\/[A-Za-z]+)\?/;
  var VW_OK = /^https:\/\/api\.vworld\.kr\/(req\/(data|address|image)|ned\/data\/[A-Za-z]+)\?/;
  function keyOf(u) { var m = /[?&]service[Kk]ey=([^&]*)/.exec(u); return m ? m[1] : ''; }
  function strip(u) { return u.replace(/([?&])(service[Kk]ey|key)=[^&]*&?/g, '$1').replace(/[?&]$/, ''); }
  function sameKey(k) { if (!k) return true; try { k = decodeURIComponent(k); } catch (e) {} return !DG_FALLBACK || k === DG_FALLBACK; }
  /* 공공데이터포털 주소 하나를 받아 → 서버 키가 있으면 프록시 주소로, 아니면 그대로 */
  function dg(u) {
    u = String(u || '');
    if (!DG_OK.test(u) || !sameKey(keyOf(u))) return u;            /* 허용 밖 · 손님 개인 키 → 그대로 */
    if ((st && st.dg) || !DG_FALLBACK) return PROXY + '?u=' + encodeURIComponent(strip(u));
    return u;
  }
  /* 브이월드 주소 — 서버 통로가 열려 있을 때만 프록시(JSONP 면 callback 을 프록시 쪽에 붙인다) */
  function vw(u) {
    u = String(u || '');
    if (!(st && st.vw) || !VW_OK.test(u)) return u;
    var cb = /[?&]callback=([^&]*)/.exec(u);
    return PROXY + '?u=' + encodeURIComponent(strip(u.replace(/([?&])callback=[^&]*&?/, '$1'))) + (cb ? '&callback=' + cb[1] : '');
  }
  w.KTS_GOV = { BASE: BASE, PROXY: PROXY, vwKey: VW_KEY, dgKey: DG_FALLBACK, kakaoKey: KAKAO_KEY, domain: DOMAIN, dg: dg, vw: vw, ready: ready, state: function () { return st; } };
})(window);
