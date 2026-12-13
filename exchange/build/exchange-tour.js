/* 459 — 교환급매물 3D 입체 연결(생성물 index.html 은 손으로 고치지 않고, 이 파일을 build/tour_inject.py 가 한 줄로 붙인다)
   · 목록 카드 사진 모서리 오렌지 배지(있는 매물만) · 분류 칩 줄 끝에 [🔄 3D 입체만] · 상세 사진 1칸에 [🔄 3D 입체 보기 | 일반 사진]
   투어 번호: #m001 → EX-001  (tour/EX-001/tour.json · tour/index.json) */
(function () {
  'use strict';
  if (!window.KTSTourData || !window.KTSTour) return;
  function idOf(h) { var m = String(h || '').match(/#m(\d{3})$/); return m ? 'EX-' + m[1] : ''; }
  var chips = document.getElementById('chips'), q = document.getElementById('q'), ON = false, btn = null;
  function filter() {
    if (!ON) return;
    Array.prototype.forEach.call(document.querySelectorAll('.card'), function (c) { if (!KTSTourData.has(idOf(c.getAttribute('href')))) c.style.display = 'none'; });
  }
  KTSTourData.ready(function (T) {
    var n = 0;
    Array.prototype.forEach.call(document.querySelectorAll('a.card[href^="#m"]'), function (c) {
      if (!T[idOf(c.getAttribute('href'))]) return;
      var ph = c.querySelector('.ph') || c; if (ph.querySelector('.kts-tour-badge')) return;
      ph.insertAdjacentHTML('beforeend', KTSTourData.badge()); c.setAttribute('data-tour', '1'); n++;
    });
    if (chips && !btn && n) {             /* 입체 매물이 0건이면 칩도 숨김(눌러서 빈 목록 방지) */
      btn = document.createElement('button'); btn.type = 'button'; btn.setAttribute('data-tour', '1'); btn.textContent = '🔄 3D 입체만' + (n ? ' ' + n : '');
      chips.appendChild(btn);
      chips.addEventListener('click', function (e) {            /* 원래 칩 처리(먼저 등록됨)가 끝난 뒤에 실행 */
        var b = e.target.closest('button'); if (!b) return;
        ON = b === btn; if (ON) filter();
      });
      if (q) q.addEventListener('input', filter);
    }
    route();
  });
  function route() {
    var id = idOf(location.hash); if (!id || !KTSTourData.has(id)) return;
    var dv = document.getElementById('view-detail'), gal = dv && dv.querySelector('.gal'); if (!gal) return;
    KTSTour.tabs([gal, dv.querySelector('#gdots')], id);
  }
  window.addEventListener('hashchange', function () { setTimeout(route, 0); });
})();

/* 502·503(019) — 상세 요약표 바로 아래 드론 뷰 한 칸. 주소(지번)만 있으면 열린다.
   · 기본 접힘, 누른 순간에만 drone3d.js 를 받는다(첫 화면 데이터·발열 0) · 한 번에 하나만, 접거나 나가면 destroy
   · 지번이 없는 매물은 칸 자체를 만들지 않는다(빈 칸 금지)
   · 목록에서 사진을 누르면 상세가 열리면서 드론이 바로 켜진다(ac45b77 의 뜻 — 그 자리 실행은 링크 이동과 겹쳐 안 보이는 곳에서 돌았다)
   · 인쇄 숨김은 shared/kts-print.css 한 곳 + 이 화면은 원래 숨기는 .sec 을 그대로 쓴다 */
(function () {
  'use strict';
  var SRC = '/shared/drone3d.js?v=20261212a', DR = null, AUTO = '', loading = null;
  var LOT = /^(.*?[가-힣0-9]+(?:동|리|가|로|길|읍|면)\s*(?:산\s*)?\d+(?:-\d+)?)(?![\d평㎡만억호층])/;
  function lotOf(t) { var m = LOT.exec(String(t || '').replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim()); return m ? m[1] : ''; }
  function load() {
    if (window.KTSDrone) return Promise.resolve();
    if (!loading) loading = new Promise(function (ok, no) {
      var s = document.createElement('script'); s.src = SRC; s.onload = ok;
      s.onerror = function () { loading = null; s.remove(); no(new Error('net')); };
      document.body.appendChild(s);
    });
    return loading;
  }
  function kill() { if (DR) { try { DR.destroy(); } catch (e) {} DR = null; } }
  var st = document.createElement('style');
  st.textContent = '.d3-head{width:100%;min-height:48px;display:flex;align-items:center;gap:8px;padding:10px 13px;text-align:left;font-size:14px;font-weight:900;color:#E8EDF5}' +
    '.d3-head span{flex:1;min-width:0}.d3-head small{display:block;margin-top:2px;font-size:11px;font-weight:700;color:#9FB0C8}.d3-head i{font-style:normal;font-size:11.5px;color:#FFA24D;white-space:nowrap}' +
    '.d3-body{padding:0 10px 11px}.d3-body[hidden]{display:none}.d3-host.kts-tour{border-radius:12px;aspect-ratio:4/3;width:100%;height:auto;max-height:72vh}' +
    '.d3-note,.d3-msg{margin:8px 2px 0;font-size:11.5px;line-height:1.55;color:#9FB0C8}.d3-msg a{color:#FFA24D;font-weight:900;text-decoration:underline}' +
    '#items .card>div a{white-space:nowrap;font-size:12px!important;padding:8px 6px!important;border-radius:9px!important}';
  document.head.appendChild(st);

  function slot() {
    kill();
    var dv = document.getElementById('view-detail'), ad = dv && dv.querySelector('.dtop .addr'); if (!ad || dv.querySelector('#threeD')) return;
    var lot = lotOf(ad.textContent), at = dv.querySelector('.nums') || dv.querySelector('.nvgrid'); if (!lot || !at) return;
    var box = document.createElement('section'); box.className = 'sec k-no3d'; box.id = 'threeD';
    box.innerHTML = '<button type="button" class="d3-head" aria-expanded="false"><span>🚁 이 자리 3D로 보기<small>위성 지형을 돌려 봅니다 · 주소만으로</small></span><i>열기</i></button>' +
      '<div class="d3-body" hidden><div class="d3-host"></div><p class="d3-note">공개 위성·지형 자료로 그린 참고 그림입니다. 경계·지목은 지적도와 대장이 기준입니다.</p></div>';
    at.insertAdjacentElement('afterend', box);
    var head = box.querySelector('.d3-head'), lab = head.querySelector('i'), body = box.querySelector('.d3-body'), host = box.querySelector('.d3-host');
    function close() { kill(); body.hidden = true; body.querySelector('.d3-host').replaceWith(host = fresh()); head.setAttribute('aria-expanded', 'false'); lab.textContent = '열기'; }
    function fresh() { var d = document.createElement('div'); d.className = 'd3-host'; return d; }
    function open() {
      head.setAttribute('aria-expanded', 'true'); body.hidden = false; lab.textContent = '여는 중…';
      load().then(function () {
        if (body.hidden || !box.isConnected) return;               /* 받는 사이 접거나 나감 */
        kill(); DR = window.KTSDrone.view(host, { q: lot }); lab.textContent = '접기';
      }, function () {
        lab.textContent = '다시 시도'; head.setAttribute('aria-expanded', 'false');
        host.className = 'd3-host d3-msg'; host.innerHTML = '3D를 불러오지 못했습니다. <a target="_blank" rel="noopener" href="https://map.kakao.com/?q=' + encodeURIComponent(lot) + '">지도로 보기</a>';
      });
    }
    head.addEventListener('click', function () { if (head.getAttribute('aria-expanded') === 'true') close(); else { if (host.className !== 'd3-host') close(); open(); } });
    if (AUTO && AUTO === location.hash) open();
    AUTO = '';
  }
  document.addEventListener('click', function (e) {
    var ph = e.target.closest ? e.target.closest('a.card .ph') : null; if (ph) AUTO = ph.closest('a.card').getAttribute('href');
  }, true);
  window.addEventListener('hashchange', function () { setTimeout(slot, 0); });
  window.addEventListener('pagehide', kill);
  slot();
})();
