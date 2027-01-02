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
   · 724 — 베타 전용 링크 ?beta=kts2026 → localStorage 'kts_beta_v1'='1' (저장·인쇄 잠금 해제)
       ?beta=off → 해제 · 끄기: BETA_ENABLED=false 하나로 전 기기 다시 잠김
   ========================================================================== */
(function (w, d) {
  'use strict';
  if (w.KtsShell) return;
  var KEY = 'kts_recent_parcels_v1', MAX = 3, ACTIVE = 'kts_active_parcels';
  var pickHooks = [], clearHooks = [], clearAllHooks = [];
  var curCfg = null, recentEl = null, clearBtn = null, armTimer = 0;

  /* ---------- 724 — 베타 전용 링크(?beta=) : 저장·인쇄 잠금 해제 ---------- */
  var BETA_ENABLED = true;        /* false로 바꾸면 베타 기기도 한 번에 다시 잠김 */
  var BETA_CODE = 'kts2026';      /* ?beta=kts2026 (대소문자 구분 없음) */
  var BETA_KEY = 'kts_beta_v1';   /* localStorage 표시 */
  var betaNotice = '';            /* 이번 로드에서 링크로 켰/껐 결과 → 1회 짧은 토스트 */

  function betaRead() { try { return w.localStorage.getItem(BETA_KEY) === '1'; } catch (e) { return false; } }
  function betaActive() { return !!(BETA_ENABLED && betaRead()); }
  function betaParam() {
    var m = /[?&]beta=([^&#]*)/.exec(w.location.search || '');
    if (!m) return null;
    var v = m[1];
    try { v = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e) { }
    return norm(v);
  }
  function betaStripUrl() {
    /* 주소창에서 beta 파라미터만 조용히 제거(다른 파라미터·해시·히스토리 그대로) */
    try {
      var s = w.location.search || '';
      if (!/[?&]beta=/.test(s)) return;
      var rest = s.replace(/^\?/, '').split('&').filter(function (p) { return p && !/^beta=/.test(p); }).join('&');
      w.history.replaceState(w.history.state, '', w.location.pathname + (rest ? '?' + rest : '') + (w.location.hash || ''));
    } catch (e) { }
  }
  (function betaFromUrl() {
    var v = betaParam();
    if (v == null) return;
    if (/^off$/i.test(v)) {
      try { w.localStorage.removeItem(BETA_KEY); } catch (e) { }
      betaNotice = 'off';
    } else if (BETA_ENABLED && v.toLowerCase() === BETA_CODE.toLowerCase()) {
      try { w.localStorage.setItem(BETA_KEY, '1'); } catch (e) { }
      betaNotice = 'on';
    }
    betaStripUrl();
  })();
  function betaPaint() {
    try {
      if (betaActive()) d.documentElement.setAttribute('data-beta', '1');
      else d.documentElement.removeAttribute('data-beta');
    } catch (e) { }
  }
  betaPaint();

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
    betaPaint();
    if (betaNotice === 'on') toast('베타 테스트 중 — 저장·인쇄가 열렸습니다');
    else if (betaNotice === 'off') toast('베타 테스트를 껐습니다');
    betaNotice = '';
  });
  w.addEventListener('storage', function (ev) {
    if (!ev || ev.key === KEY || ev.key == null) paintRecent();
    if (!ev || ev.key === BETA_KEY || ev.key == null) betaPaint();
  });

  w.KtsShell = {
    MAX: MAX, KEY: KEY,
    recent: { list: read, add: add, remove: remove, clear: clearRecent, render: renderRecent },
    setActive: setActive, getActive: getActive,
    mountTopbar: mountTopbar, boot: boot,
    clearAll: clearAll, toast: toast,
    lock: { open: openLock, close: closeLock, isPaid: isPaid, setPaidCheck: function (fn) { paidHook = fn; } },
    beta: { active: betaActive, key: BETA_KEY, enabled: function () { return BETA_ENABLED; } },
    onPick: function (fn) { if (typeof fn === 'function') pickHooks.push(fn); },
    onClear: function (fn) { if (typeof fn === 'function') clearHooks.push(fn); },
    onClearAll: function (fn) { if (typeof fn === 'function') clearAllHooks.push(fn); },
    cfg: function () { return curCfg; },
    autoLabel: autoLabel,
    _paint: paintRecent
  };

  /* ---------- 723 — 저장·인쇄 잠금: 무료는 화면 보기까지, 저장·인쇄는 등기부 발급 시에만 ---------- */
  var PAY_SEL = '#kPvTabs [data-sv],#kPvTabs [data-pr],#kPvPdf,#kPvSave,#kPvPrint,#kPvHwpx,#hbMapSave,#hbMapPrint,#kRegiPdf';
  /* 730 — 한방 열람(#hbRun·#hbRunFree)은 무료 손님도 된다. 잠그는 것은 저장·이미지·인쇄뿐 */
  var paidHook = null;
  function isKakao() { return !!(d.body && d.body.classList && d.body.classList.contains('ktsh-block-kakao')); }
  function isPaid() {
    if (typeof paidHook === 'function') { try { if (paidHook()) return true; } catch (e) { } }
    try { if (w.KTS && typeof w.KTS.isMaster === 'function' && w.KTS.isMaster()) return true; } catch (e) { }
    if (betaActive()) return true; /* 724 — ?beta=kts2026 링크로 연 기기는 저장·인쇄 열림 */
    return false;
  }
  function lockCss() {
    if (d.getElementById('ktshLockCss')) return;
    var s = d.createElement('style'); s.id = 'ktshLockCss';
    s.textContent = '#ktshLockLay{position:fixed;inset:0;z-index:9995;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(3,7,16,.72)}'
      + '#ktshLockLay[hidden]{display:none!important}'
      + '#ktshLockBox{box-sizing:border-box;width:min(340px,100%);padding:18px 16px 14px;border:1px solid rgba(255,122,0,.55);border-radius:16px;background:#0f1c30;color:#f4f6fb;box-shadow:0 24px 60px rgba(0,0,0,.55);text-align:left;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic","Pretendard Variable",Pretendard,sans-serif;word-break:keep-all}'
      + '#ktshLockBox b{display:block;font-size:17px;font-weight:900;color:#fff;letter-spacing:-.3px}'
      + '#ktshLockBox p{margin:8px 0 0;font-size:13px;line-height:1.55;color:#b9c7db}'
      + '#ktshLockBox .ktsh-lockbtns{display:flex;gap:8px;margin-top:14px}'
      + '#ktshLockBox a,#ktshLockBox button{flex:1;display:flex;align-items:center;justify-content:center;min-height:46px;padding:8px 10px;border-radius:12px;font-family:inherit;font-size:13.5px;font-weight:900;text-decoration:none;cursor:pointer}'
      + '#ktshLockBox a{background:linear-gradient(180deg,#FF8A2B,#ff6b00);color:#0A1224;border:0}'
      + '#ktshLockBox button{background:#13213b;border:1px solid #33496d;color:#dbe5f5}'
      + '#ktshLockBox a:focus-visible,#ktshLockBox button:focus-visible{outline:2px solid #ffa24d;outline-offset:2px}'
      + '@media print{#ktshLockLay{display:none!important}}';
    (d.head || d.documentElement).appendChild(s);
  }
  function lockLay() {
    var lay = d.getElementById('ktshLockLay');
    if (lay) return lay;
    lockCss();
    lay = d.createElement('div'); lay.id = 'ktshLockLay'; lay.hidden = true;
    lay.innerHTML = '<div id="ktshLockBox" role="dialog" aria-modal="true" aria-labelledby="ktshLockT">'
      + '<b id="ktshLockT">저장·인쇄는 등기회원만 됩니다</b>'
      + '<p>등기부를 저장해야 함께 저장됩니다.</p>'
      + '<p>충전하시면 등기회원이 되고 바로 열립니다. 무료 회원은 보기만 됩니다.</p>'
      + '<div class="ktsh-lockbtns"><a href="/billing/">충전하기</a><button type="button" data-lock="x">닫기</button></div></div>';
    d.body.appendChild(lay);
    lay.addEventListener('click', function (e) {
      if (e.target === lay || (e.target.closest && e.target.closest('[data-lock="x"]'))) closeLock();
    });
    return lay;
  }
  function openLock() {
    var lay = lockLay(); lay.hidden = false;
    var b = lay.querySelector('button'); if (b) { try { b.focus({ preventScroll: true }); } catch (e) { } }
  }
  function closeLock() { var lay = d.getElementById('ktshLockLay'); if (lay) lay.hidden = true; }
  /* 카카오(1초 진단·원클릭 발급) 블록에서만 — 저장·PDF·PNG·한글·인쇄·합본 저장·등기부 PDF 내려받기 */
  d.addEventListener('click', function (e) {
    if (!isKakao() || isPaid()) return;
    var t = e.target && e.target.closest ? e.target.closest(PAY_SEL) : null;
    if (!t) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    openLock();
  }, true);
  d.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var lay = d.getElementById('ktshLockLay'); if (lay && !lay.hidden) { e.preventDefault(); closeLock(); }
  }, true);
  try {
    var _realPrint = w.print;
    w.print = function () {
      if (isKakao() && !isPaid()) { openLock(); return; }
      return _realPrint.apply(w, arguments);
    };
  } catch (e) { }
})(window, document);
