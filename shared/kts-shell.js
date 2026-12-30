/* ==========================================================================
   KTS 레고형 공통 틀 (717) — shared/kts-shell.js
   · KtsShell.mountTopbar({block, title, icon, mode, status, headerSel})
       왼쪽 [← 뒤로가기] (같은 도메인 history → history.back(), 외부 직접 진입 → '/')
       가운데 블록 아이콘 + 이름 · 오른쪽 [전체 메뉴] → '/'
   · KtsShell.recent : localStorage 'kts_recent_parcels_v1' 최대 3개 FIFO
       .list() .add({q,label}) .remove(q) .clear() .render(el,{onPick})
   · KtsShell.clearAll() : 화면 입력칸·선택 필지·미리보기/사진 상태 초기화(2단계 확인 버튼)
   · KtsShell.setActive(list) / .getActive() : 블록 사이 선택 필지 전달
       sessionStorage 'kts_active_parcels' + URL ?q=...
   · 페이지 쪽 연결: KtsShell.onPick(fn) · KtsShell.onClear(fn) · KtsShell.onClearAll(fn)
   · <script src="/shared/kts-shell.js" data-block="kakao" data-title="..."
       data-icon="⚡" data-mode="fixed|replace|none" data-recent="1" data-clear="1"
       data-recent-at="#kForm" data-input="#kAddr" data-autoboot="0"></script>
   ========================================================================== */
(function (w, d) {
  'use strict';
  if (w.KtsShell) return;
  var KEY = 'kts_recent_parcels_v1', MAX = 3, ACTIVE = 'kts_active_parcels';
  var pickHooks = [], clearHooks = [], clearAllHooks = [];
  var curCfg = null, recentEl = null, clearBtn = null, armTimer = 0;

  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function keyOf(s) { return norm(s).replace(/[\s,·|]+/g, '').toLowerCase(); }

  /* ---------- 최근 조회 칩 저장(최대 3 · FIFO) ---------- */
  function read() {
    var a;
    try { a = JSON.parse(w.localStorage.getItem(KEY) || '[]'); } catch (e) { a = []; }
    if (!Array.isArray(a)) return [];
    var out = [], seen = {};
    for (var i = 0; i < a.length && out.length < MAX; i++) {
      var it = a[i] || {}, q = norm(it.q);
      if (!q) continue;
      var k = keyOf(q); if (seen[k]) continue; seen[k] = 1;
      out.push({ q: q, label: norm(it.label) || autoLabel(q), at: +it.at || 0 });
    }
    return out;
  }
  function write(list) {
    list = (list || []).slice(0, MAX);
    try { w.localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { }
    fire('kts:recent');
    paintRecent();
    return list;
  }
  function fire(name, detail) {
    try { w.dispatchEvent(new CustomEvent(name, { detail: detail })); } catch (e) { }
  }
  function autoLabel(q) {
    var s = norm(q); if (!s) return '';
    var parts = s.split(/\s*[,|·]\s*|\n+/).map(norm).filter(Boolean);
    var toks = parts[0].split(' '), jb = toks.pop() || '';
    if (/^산$/.test(jb) && toks.length) jb = '산 ' + (toks.pop() || '');
    else if (/^산$/.test(toks[toks.length - 1] || '')) { toks.pop(); jb = '산 ' + jb; }
    var dong = toks[toks.length - 1] || '';
    var base = (dong && dong !== jb ? dong + ' ' : '') + jb;
    if (base.length > 22) base = base.slice(0, 21) + '…';
    return parts.length > 1 ? base + ' 외 ' + (parts.length - 1) + '필지' : base;
  }
  function add(item) {
    item = item || {};
    var q = norm(item.q || (item.items && item.items.join(', ')));
    if (!q) return read();
    var k = keyOf(q), old = null;
    var a = read().filter(function (x) { if (keyOf(x.q) === k) { old = x; return false; } return true; });
    var label = norm(item.label) || (old && old.label) || autoLabel(q);
    a.unshift({ q: q, label: label, at: Date.now() });
    return write(a.slice(0, MAX));
  }
  function remove(q) { var k = keyOf(q); return write(read().filter(function (x) { return keyOf(x.q) !== k; })); }
  function clearRecent() { return write([]); }

  /* ---------- 선택 필지 전달 ---------- */
  function setActive(list) {
    try {
      if (list && list.length) w.sessionStorage.setItem(ACTIVE, JSON.stringify(list));
      else w.sessionStorage.removeItem(ACTIVE);
    } catch (e) { }
  }
  function getActive() {
    try { var a = JSON.parse(w.sessionStorage.getItem(ACTIVE) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }

  /* ---------- 공통 상단 바 ---------- */
  function goBack(cfg) {
    if (cfg && cfg.backHref) { w.location.href = cfg.backHref; return; }
    var ref = ''; try { ref = d.referrer || ''; } catch (e) { }
    var same = false;
    if (ref && ref.indexOf(w.location.origin) === 0) {
      try { same = (new URL(ref, w.location.href)).pathname !== w.location.pathname; } catch (e) { same = true; }
    }
    /* 같은 도메인의 다른 화면에서 들어왔을 때만 브라우저 뒤로. 직접 진입·같은 화면 리다이렉트(버전 가드)는 홈으로 */
    if (same && w.history.length > 1) w.history.back();
    else w.location.href = '/';
  }
  function buildBar(cfg, statusNode) {
    var frag = d.createDocumentFragment();
    var bk = d.createElement('button');
    bk.type = 'button'; bk.className = 'ktsh-btn ktsh-back'; bk.setAttribute('aria-label', '뒤로 가기');
    bk.innerHTML = '<span aria-hidden="true">←</span> 뒤로가기';
    bk.addEventListener('click', function () { goBack(cfg); });
    frag.appendChild(bk);

    var ti = d.createElement('div'); ti.className = 'ktsh-title';
    ti.innerHTML = '<span class="ktsh-ico" aria-hidden="true">' + (cfg.icon || '🧱') + '</span><b></b>';
    ti.querySelector('b').textContent = cfg.title || '';
    frag.appendChild(ti);

    if (statusNode) { statusNode.className = 'ktsh-st'; frag.appendChild(statusNode); }

    var mn = d.createElement('a'); mn.className = 'ktsh-btn ktsh-menu'; mn.href = '/'; mn.textContent = '전체 메뉴';
    mn.setAttribute('aria-label', '전체 메뉴 — KTS 원클릭 허브');
    frag.appendChild(mn);
    return frag;
  }
  function mountTopbar(cfg) {
    cfg = cfg || {};
    var mode = cfg.mode || 'fixed';
    if (mode === 'none') return null;
    if (d.querySelector('.ktsh-bar, .ktsh-head')) return d.querySelector('.ktsh-bar, .ktsh-head');
    if (mode === 'replace') {
      var head = d.querySelector(cfg.headerSel || 'header');
      if (!head) return null;
      var st = cfg.statusSel ? head.querySelector(cfg.statusSel) : null;
      if (st) st.parentNode.removeChild(st);
      head.innerHTML = '';
      head.appendChild(buildBar(cfg, st || null));
      head.classList.add('ktsh-head');
      d.body.classList.add('ktsh-block-' + (cfg.block || 'x'), 'ktsh-head-on');
      return head;
    }
    var bar = d.createElement('div');
    bar.className = 'ktsh-bar'; bar.setAttribute('role', 'navigation'); bar.setAttribute('aria-label', '블록 공통 바');
    bar.appendChild(buildBar(cfg));
    d.body.insertBefore(bar, d.body.firstChild);
    d.body.classList.add('ktsh-fixed', 'ktsh-block-' + (cfg.block || 'x'));
    var h = bar.offsetHeight || 50;
    d.body.style.paddingTop = h + 'px';
    d.documentElement.style.setProperty('--ktsh-h', h + 'px');
    /* 카카오: 머리(헤더)가 결과 화면에서 sticky로 따라 올라올 때 공통 바 아래에 정확히 멈추게 */
    if (cfg.block === 'kakao') {
      var s = d.createElement('style'); s.id = 'ktshKakaoSticky';
      s.textContent = 'body.ktsh-block-kakao:has(#kakao[data-step="2"])>header,body.ktsh-block-kakao:has(#kakao[data-step="3"])>header{top:calc(var(--ktsh-h,50px) - var(--kny,0px))!important}'
        + 'body.ktsh-block-kakao #kNavBack,body.ktsh-block-kakao #kNavHome{display:none!important}'
        + 'body.ktsh-block-kakao .knav span{margin-left:auto}'
        + 'html:has(body.ktsh-block-kakao):has(#kakao[data-step="2"]){scroll-padding-top:calc(76px + var(--ktsh-h,50px))!important}';
      d.head.appendChild(s);
    }
    return bar;
  }

  /* ---------- 최근 조회 칩 그리기 ---------- */
  function pickItem(item, cfg) {
    cfg = cfg || curCfg || {};
    var inp = cfg.inputSel ? d.querySelector(cfg.inputSel) : null;
    if (inp) {
      inp.value = item.q;
      try { inp.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) { }
      try { inp.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) { }
    }
    for (var i = 0; i < pickHooks.length; i++) { try { pickHooks[i](item); } catch (e) { } }
  }
  function paintRecent() {
    if (!recentEl) return;
    var a = read();
    recentEl.innerHTML = '';
    var lab = d.createElement('i'); lab.textContent = '최근 조회'; recentEl.appendChild(lab);
    if (!a.length) {
      var em = d.createElement('span'); em.className = 'ktsh-empty'; em.textContent = '아직 없어요 — 조회하면 여기에 3개까지 쌓입니다';
      recentEl.appendChild(em);
    }
    a.forEach(function (it) {
      var c = d.createElement('span');
      c.className = 'ktsh-chip'; c.setAttribute('role', 'button'); c.tabIndex = 0;
      c.textContent = it.label || it.q; c.title = it.q;
      c.addEventListener('click', function () { pickItem(it); });
      c.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickItem(it); } });
      recentEl.appendChild(c);
    });
    if (cfgClear) {
      var cb = d.createElement('button');
      cb.type = 'button'; cb.className = 'ktsh-clear' + (armTimer ? ' armed' : '');
      cb.textContent = armTimer ? '한 번 더 누르면 지워요' : '전체 지우기';
      cb.setAttribute('aria-label', '전체 지우기');
      cb.addEventListener('click', function () { onClearBtn(cb); });
      recentEl.appendChild(cb);
      clearBtn = cb;
    }
  }
  var cfgClear = false;
  function toast(msg) {
    var t = d.getElementById('ktshToast');
    if (!t) { t = d.createElement('div'); t.id = 'ktshToast'; t.className = 'ktsh-toast'; t.setAttribute('role', 'status'); d.body.appendChild(t); }
    t.textContent = msg; t.classList.add('on');
    clearTimeout(t._tm); t._tm = setTimeout(function () { t.classList.remove('on'); }, 2400);
  }
  function onClearBtn(btn) {
    if (!armTimer) {
      btn.classList.add('armed'); btn.textContent = '한 번 더 누르면 지워요';
      armTimer = setTimeout(function () { armTimer = 0; if (clearBtn) { clearBtn.classList.remove('armed'); clearBtn.textContent = '전체 지우기'; } }, 4000);
      return;
    }
    clearTimeout(armTimer); armTimer = 0;
    clearAll();
    if (clearBtn) { clearBtn.classList.remove('armed'); clearBtn.textContent = '전체 지우기'; }
  }
  function clearAll(opts) {
    opts = opts || {};
    try { w.sessionStorage.removeItem(ACTIVE); } catch (e) { }
    if (opts.inputSel !== false) {
      var sels = opts.inputs || (curCfg && curCfg.inputSel ? [curCfg.inputSel] : []);
      for (var i = 0; i < sels.length; i++) {
        var el = d.querySelector(sels[i]);
        if (el && ('value' in el)) {
          el.value = '';
          try { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) { }
        }
      }
    }
    for (var j = 0; j < clearHooks.length; j++) { try { clearHooks[j](); } catch (e) { } }
    for (var k = 0; k < clearAllHooks.length; k++) { try { clearAllHooks[k](); } catch (e) { } }
    try { d.dispatchEvent(new CustomEvent('kts:clearall')); } catch (e) { }
    fire('kts:clearall');
    toast('입력칸 · 선택 필지 · 미리보기를 모두 비웠습니다');
  }
  function renderRecent(el, opts) {
    opts = opts || {};
    if (!el) return;
    recentEl = el; el.classList.add('ktsh-recent'); el.setAttribute('role', 'group'); el.setAttribute('aria-label', '최근 조회');
    cfgClear = opts.clear !== false;
    paintRecent();
  }

  /* ---------- 설정 읽고 자동 부팅 ---------- */
  function readCfg() {
    var s = d.currentScript;
    if (!s) return null;
    var o = s.dataset || {};
    if (!o.block && !o.mode) return null;
    return {
      block: o.block || '', title: o.title || 'KTS 원클릭', titleHanbang: o.titleHanbang || '',
      icon: o.icon || '🧱', mode: o.mode || 'fixed', statusSel: o.status || '',
      headerSel: o.header || 'header', recent: o.recent === '1', clear: o.clear === '1',
      recentAt: o.recentAt || '', reactPos: o.recentPos || 'after', inputSel: o.input || '',
      backHref: o.backHref || '', autoboot: o.autoboot !== '0'
    };
  }
  var scriptCfg = readCfg();

  function boot(cfg) {
    cfg = cfg || scriptCfg; if (!cfg) return;
    curCfg = cfg;
    var isHan = cfg.block === 'kakao' && /[?&]hanbang=1/.test(w.location.search);
    if (isHan && cfg.titleHanbang) cfg.title = cfg.titleHanbang;
    mountTopbar(cfg);
    if (cfg.recent && cfg.recentAt) {
      var at = d.querySelector(cfg.recentAt);
      if (at) {
        var box = d.createElement('div'); box.id = 'ktshRecent';
        at.insertAdjacentElement(cfg.reactPos === 'before' ? 'beforebegin' : 'afterend', box);
        renderRecent(box, { clear: cfg.clear });
      }
    }
    if (cfg.block === 'kakao' && d.documentElement.classList.contains('hb-only')) {
      /* 한방 전용 모드: 머리(헤더)는 CSS가 숨기므로 공통 바와 겹치지 않음 */
    }
    d.body.classList.add('ktsh-on');
  }
  function whenReady(fn) {
    if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', fn); else fn();
  }
  whenReady(function () {
    if (scriptCfg && scriptCfg.autoboot) boot(scriptCfg);
    paintRecent();
  });
  w.addEventListener('storage', function (ev) {
    if (!ev || ev.key === KEY || ev.key == null) paintRecent();
  });

  w.KtsShell = {
    MAX: MAX, KEY: KEY,
    recent: { list: read, add: add, remove: remove, clear: clearRecent, render: renderRecent },
    setActive: setActive, getActive: getActive,
    mountTopbar: mountTopbar, boot: boot,
    clearAll: clearAll, toast: toast,
    onPick: function (fn) { if (typeof fn === 'function') pickHooks.push(fn); },
    onClear: function (fn) { if (typeof fn === 'function') clearHooks.push(fn); },
    onClearAll: function (fn) { if (typeof fn === 'function') clearAllHooks.push(fn); },
    cfg: function () { return curCfg; },
    autoLabel: autoLabel,
    _paint: paintRecent
  };
})(window, document);
