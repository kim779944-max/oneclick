/* 474 — 1호 세트(/area/ · /slope/ · /gongbu/) 필지 넘김 규약.
   주소 1개가 아니라 {q, jibun, pnu, lat, lon, tab}을 넘긴다.
   1순위: URL 파라미터 → 2순위: sessionStorage(같은 탭에서만) → 3순위: 없음
   단, URL에 q 또는 pnu가 있으면 그 URL만 믿는다(다른 주소의 옛 PNU가 섞여 들어오지 않게). */
(function (w) {
  var K = 'kts_parcel_v1', KEYS = ['q', 'jibun', 'pnu', 'lat', 'lon', 'tab'];
  function num(v) { if (v == null || v === '') return null; var n = +v; return isFinite(n) ? n : null }
  function rd() { try { return JSON.parse(sessionStorage.getItem(K) || 'null') || {} } catch (e) { return {} } }
  function wr(o) { try { sessionStorage.setItem(K, JSON.stringify(o)) } catch (e) {} }
  function has(v) { return v != null && v !== '' }
  var P = {
    read: function () {
      var q = new URLSearchParams(location.search), s = rd(), o = {};
      var urlOnly = has(q.get('q')) || has(q.get('pnu'));
      KEYS.forEach(function (k) {
        var v = q.get(k);
        if (has(v)) o[k] = v;
        else if (!urlOnly && has(s[k])) o[k] = s[k];
      });
      o.lat = num(o.lat); o.lon = num(o.lon);
      if (o.pnu && !/^\d{19}$/.test(String(o.pnu))) delete o.pnu;
      return o;
    },
    save: function (o, keepUrl) {          /* 지금 화면 상태를 저장 + 주소창에 반영 */
      var cur = rd(), k;
      if (o && has(o.q) && cur.q && o.q !== cur.q && !has(o.pnu)) { delete cur.pnu; delete cur.lat; delete cur.lon; delete cur.jibun }
      for (k in (o || {})) if (has(o[k])) cur[k] = o[k];
      wr(cur);
      if (!keepUrl) try {
        var q = new URLSearchParams(location.search);
        KEYS.forEach(function (k2) { if (has(cur[k2])) q.set(k2, cur[k2]); else q.delete(k2) });
        history.replaceState(history.state, '', location.pathname + '?' + q.toString() + location.hash);
      } catch (e) {}
      return cur;
    },
    href: function (path, o) {             /* 바로가기 주소 만들기 — 항상 최신 상태 */
      var cur = rd(), k;
      for (k in (o || {})) if (has(o[k])) cur[k] = o[k];
      var q = new URLSearchParams();
      KEYS.forEach(function (k2) { if (has(cur[k2])) q.set(k2, cur[k2]) });
      var s = q.toString(); return path + (s ? '?' + s : '');
    },
    bind: function (sel, path, extra) {    /* 링크를 누르는 순간 최신 상태로 갈아끼운다 */
      var a = document.querySelector(sel); if (!a) return;
      function upd() { var o = typeof extra === 'function' ? extra() : extra; if (rd().q || (o && o.q)) a.href = P.href(path, o) }
      a.addEventListener('pointerdown', upd, { passive: true });
      a.addEventListener('mousedown', upd, { passive: true });
      a.addEventListener('focus', upd);
      a.addEventListener('click', upd);
      upd();
    }
  };
  w.KtsParcel = P;
})(window);
