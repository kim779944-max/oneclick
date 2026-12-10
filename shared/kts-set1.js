/* 004(481) — 1호 세트(/area/·/slope/·/gongbu/)가 자기 1장 판과 요약을 /set1/ 에 넘기는 규약.
   · 저장은 sessionStorage 만 — localStorage 금지(다음 날 옛 필지가 손님 서류에 섞이면 안 된다)
   · 키는 pnu(19자리) → 없으면 공백 정리한 q. 키가 다르면 '옛 필지'로 보고 합치지 않는다 */
(function (w) {
  var K = 'kts_set1_v1', L = 'kts_parcel_list_v1', TTL = 30 * 60 * 1000;
  function rd() { try { return JSON.parse(sessionStorage.getItem(K) || '{}') || {}; } catch (e) { return {}; } }
  function wr(o) { try { sessionStorage.setItem(K, JSON.stringify(o)); return true; } catch (e) { return false; } }
  function norm(q) { return String(q || '').replace(/\s+/g, ' ').trim(); }
  function keyOf(o) { var p = String((o && o.pnu) || ''); return /^\d{19}$/.test(p) ? p : norm(o && o.q); }
  var P = {
    TTL: TTL, keyOf: keyOf,
    put: function (kind, obj) {
      var all = rd(), o = obj || {};
      o.kind = kind; o.at = Date.now(); o.k = keyOf(o);
      all[kind] = o;
      if (wr(all)) return true;
      /* 용량 초과 — 판 그림(page)을 빼고 숫자만이라도 넘긴다 */
      o.page = null; o.noPage = true; all[kind] = o; return wr(all) ? 'nopage' : false;
    },
    get: function () { return rd(); },
    pick: function (cur) {
      var k = keyOf(cur || {}), all = rd(), out = {};
      ['area', 'slope', 'gongbu'].forEach(function (n) {
        var e = all[n]; if (!e) { out[n] = null; return; }
        if (k && e.k !== k) { out[n] = { stale: 'other', at: e.at, q: e.q }; return; }
        out[n] = e; if (Date.now() - (e.at || 0) > TTL) e.old = true;
      });
      return out;
    },
    list: function () { try { return JSON.parse(sessionStorage.getItem(L) || '[]') || []; } catch (e) { return []; } },
    setList: function (arr) { try { sessionStorage.setItem(L, JSON.stringify(arr || [])); return true; } catch (e) { return false; } },
    href: function (path, o) {
      var q = new URLSearchParams(), c = o || {};
      if (c.q) q.set('q', c.q); if (c.pnu) q.set('pnu', c.pnu); if (c.jibun) q.set('jibun', c.jibun);
      var ls = c.list !== undefined ? c.list : P.list();
      if (ls && ls.length) q.set('list', JSON.stringify(ls));
      q.set('n', String((ls || []).length || (c.q ? 1 : 0)));
      var s = q.toString(); return path + (s ? '?' + s : '');
    },
    bind: function (sel, path, extra) {
      var a = document.querySelector(sel); if (!a) return;
      function upd() { var o = typeof extra === 'function' ? extra() : (extra || {}); a.href = P.href(path, o); }
      ['pointerdown', 'mousedown', 'focus', 'click'].forEach(function (ev) { a.addEventListener(ev, upd, ev === 'pointerdown' || ev === 'mousedown' ? { passive: true } : false); });
      upd();
    },
    img: function (cv, wd, q) {
      if (!cv || !cv.width) return '';
      var k = Math.min(1, wd / cv.width), c2 = document.createElement('canvas');
      c2.width = Math.round(cv.width * k); c2.height = Math.round(cv.height * k);
      var g = c2.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c2.width, c2.height); g.drawImage(cv, 0, 0, c2.width, c2.height);
      try { return c2.toDataURL('image/jpeg', q || 0.86); } catch (e) { return ''; }
    }
  };
  w.KtsSet1 = P;
})(window);
