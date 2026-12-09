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
