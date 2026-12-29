/* =============================================================================
   692 — 손님에게 주기 (shared/give-sheet.js)
   -----------------------------------------------------------------------------
   대표님 로그인 뒤에서만 열리는 시트(모달).
   · 분류된 손님용 서비스 목록에서 항목 하나만(문자·카톡) 또는 여러 개를 골라
     묶음 문구로 보낸다.  (새 페이지 중복 제작 없음 — 기존 주소 그대로 연결)
   · 문자: sms:{번호}?body={문구}  (iOS 는 sms:{번호}&body=)
   · 카톡: navigator.share({title,text}) → 없으면 클립보드 복사 + 토스트
   · 여는 문:  <… data-kts-give> 단추 클릭  또는  KTSGive.open()
   · 대표님 로그인(KTS.isMaster()) 전에는 열리지 않는다.
   ============================================================================= */
(function (w, d) {
  'use strict';
  if (w.KTSGive) return;

  var ORIGIN = 'https://autooneclick.com';
  var PHONE_KEY = 'kts_give_phone';

  var CATS = [
    { id: 'map', no: '①', name: '지도 세트', items: [
      { id: 'land',  name: '면적·경사도 통합', desc: '필지 하나로 면적·경사·공부를 한 화면에', url: '/land/' },
      { id: 'area',  name: '면적 그리기',      desc: '지도에서 땅을 눌러 면적·평수를 그려서 계산', url: '/area/' },
      { id: 'slope', name: '경사도',           desc: '지번 하나로 그 자리 필지 경사도가 그림으로', url: '/slope/' }
    ]},
    { id: 'docs5', no: '②', name: '5대 서류 한방발급', items: [
      { id: 'hanbang', name: '5대 서류 한방발급', desc: '주소 하나로 등기부·4대 공부 등 5대 서류를 한 번에 발급', url: '/hanbang/' }
    ]},
    { id: 'maponly', no: '③', name: '지도만', items: [
      { id: 'landmap', name: '통합 지도', desc: '실제 지도·면적·경사가 다 있는 통합 지도', url: '/land/' },
      { id: 'landreport', name: '토지 사전검토', desc: '경사·구적·입지 토지 사전검토 리포트', url: '/land-report/' }
    ]},
    { id: 'diag', no: '④', name: '1초 진단', items: [
      { id: 'kakao', name: '1초 진단', desc: '주소 하나로 토지·건물 24칸 종합진단', url: '/kakao/' }
    ]},
    { id: 'docset', no: '⑤', name: '문서 세트', items: [
      { id: 'contract', name: '1초 계약서', desc: '표준 계약서 원본 그대로, 빈칸만 채워 서명까지', url: '/contract/' },
      { id: 'bizcard',  name: '전자명함',   desc: '내 전자명함을 만들어 링크 하나로 보내기', url: '/bizcard/' }
    ]},
    { id: 'appraisal', no: '⑥', name: '예상 감정가', items: [
      { id: 'appraisal', name: '예상 감정가', desc: '실거래·요인별 보정으로 예상 감정가 계산', url: '/appraisal/', note: '오픈 예정' }
    ]}
  ];

  var PRESETS = [
    { id: 'map',   label: '지도 세트', ids: ['land', 'area', 'slope'] },
    { id: 'docs5', label: '5대 서류',  ids: ['hanbang'] },
    { id: 'diag',  label: '1초 진단',  ids: ['kakao'] }
  ];

  var root = null, panel = null, phoneEl = null, prevOverflow = null;
  var sel = new Set();
  var toastTimer = 0;

  /* ---------- 작은 도구 ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function lsGet(k) { try { return w.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { w.localStorage.setItem(k, v); } catch (e) {} }
  function isMaster() { return !!(w.KTS && w.KTS.isMaster && w.KTS.isMaster()); }

  function allItems() {
    var out = [];
    CATS.forEach(function (c) { c.items.forEach(function (it) { out.push({ cat: c, item: it }); }); });
    return out;
  }
  function findItem(id) {
    var r = null;
    CATS.forEach(function (c) { c.items.forEach(function (it) { if (it.id === id) r = { cat: c, item: it }; }); });
    return r;
  }
  function isPending(it) { return !!it.pending; }
  function isSelectable(it) { return !isPending(it); }

  /* ---------- 문구 ---------- */
  function buildText(list) {
    if (!list || !list.length) return '';
    if (list.length === 1) {
      var x = list[0];
      return '[KTS 원클릭] ' + x.item.name + '\n' + x.item.desc + '\n' + ORIGIN + x.item.url;
    }
    var groups = [];
    CATS.forEach(function (c) {
      var its = c.items.filter(function (it) {
        return list.some(function (x) { return x.item.id === it.id; });
      });
      if (!its.length) return;
      groups.push('▶ ' + c.name + '\n' + its.map(function (it) {
        return '· ' + it.name + '\n  ' + it.desc + '\n  ' + ORIGIN + it.url;
      }).join('\n'));
    });
    return '[KTS 원클릭] 손님께 드리는 링크 ' + list.length + '개\n\n' + groups.join('\n\n') + '\n\n필요한 것만 눌러서 바로 쓰세요.';
  }

  /* ---------- 문자 sms: 링크 ---------- */
  function isIOS() {
    return /iPad|iPhone|iPod/.test(w.navigator.userAgent || '') ||
      (w.navigator.platform === 'MacIntel' && w.navigator.maxTouchPoints > 1);
  }
  function digits(s) { return String(s == null ? '' : s).replace(/[^0-9+]/g, ''); }
  function smsHref(phone, text) {
    var sep = isIOS() ? '&' : '?';
    return 'sms:' + digits(phone) + sep + 'body=' + encodeURIComponent(text);
  }

  /* ---------- 복사·카톡 ---------- */
  function legacyCopy(t) {
    try {
      var ta = d.createElement('textarea');
      ta.value = t; ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      d.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, t.length);
      var ok = d.execCommand('copy'); ta.remove(); return ok;
    } catch (e) { return false; }
  }
  function copyText(t) {
    return new Promise(function (res) {
      if (w.navigator.clipboard && w.navigator.clipboard.writeText) {
        w.navigator.clipboard.writeText(t).then(function () { res(true); }, function () { res(legacyCopy(t)); });
      } else res(legacyCopy(t));
    });
  }
  function sendKakao(t) {
    if (w.navigator.share) {
      var p = null;
      try { p = w.navigator.share({ title: 'KTS 원클릭', text: t }); } catch (e) { p = null; }
      if (p && p.then) {
        p.then(function () { toast('공유 창에서 카톡을 골라 주세요.'); },
          function (err) {
            if (err && err.name === 'AbortError') return;
            copyText(t).then(function (ok) { toast(ok ? '카톡에 붙여넣기 하시면 돼요!' : '복사가 막혔어요. 문구를 길게 눌러 복사해 주세요.'); });
          });
        return;
      }
    }
    copyText(t).then(function (ok) { toast(ok ? '카톡에 붙여넣기 하시면 돼요!' : '복사가 막혔어요. 문구를 길게 눌러 복사해 주세요.'); });
  }

  /* ---------- 화면 ---------- */
  function html() {
    var h = '';
    h += '<div class="kgive-scrim" data-kg-scrim="1">';
    h += '<div class="kgive-panel" role="dialog" aria-modal="true" aria-labelledby="kgiveTitle" tabindex="-1">';
    h += '<div class="kgive-hd"><b id="kgiveTitle">손님에게 주기</b><button type="button" class="kgive-x" aria-label="닫기">✕</button></div>';
    h += '<div class="kgive-bd">';
    h += '<div class="kgive-ph"><label for="kgivePhone">받는 번호 <em>(선택)</em></label>' +
         '<input id="kgivePhone" type="tel" inputmode="tel" autocomplete="off" placeholder="010-0000-0000">' +
         '<p>넣으면 문자 앱에 번호가 채워져요. 비워 두어도 돼요.</p></div>';
    h += '<div class="kgive-pre" role="group" aria-label="자주 쓰는 묶음"><span>자주 쓰는 묶음</span>';
    PRESETS.forEach(function (p) {
      h += '<button type="button" data-kg-preset="' + p.id + '" aria-pressed="false">' + esc(p.label) + '</button>';
    });
    h += '</div>';
    CATS.forEach(function (c) {
      h += '<section class="kgive-cat" data-kg-cat="' + c.id + '"><h3><i>' + c.no + '</i>' + esc(c.name) + '</h3>';
      c.items.forEach(function (it) {
        var badge = it.pending
          ? '<span class="kgive-badge" data-kg-badge="' + it.id + '">준비 중</span>'
          : (it.note ? '<span class="kgive-badge soon">' + esc(it.note) + '</span>' : '');
        h += '<div class="kgive-it" data-kg-item="' + it.id + '">' +
             '<label class="kgive-chk"><input type="checkbox" data-kg-ck="' + it.id + '">' +
             '<span class="kgive-tx"><b>' + esc(it.name) + badge + '</b><i>' + esc(it.desc) + '</i></span></label>' +
             '<div class="kgive-go"><span>주기</span>' +
             '<a data-kg-kind="sms" data-kg-sms="' + it.id + '">문자</a>' +
             '<button type="button" data-kg-kakao="' + it.id + '">카톡</button>' +
             '</div></div>';
      });
      h += '</section>';
    });
    h += '</div>';
    h += '<div class="kgive-ft"><span id="kgiveCnt">고른 것 0개</span>' +
         '<a data-kg-bulk="sms" id="kgiveBulkSms">묶음 문자</a>' +
         '<button type="button" class="pri" data-kg-bulk="kakao">묶음 카톡</button></div>';
    h += '<div class="kgive-toast" role="status" hidden></div>';
    h += '</div></div>';
    return h;
  }

  function css() {
    return [
      '#kgiveRoot{position:relative;z-index:10050}',
      '#kgiveRoot [hidden]{display:none!important}',
      '#kgiveRoot *{box-sizing:border-box}',
      '.kgive-scrim{position:fixed;inset:0;z-index:10050;background:rgba(4,9,20,.78);display:flex;align-items:flex-end;justify-content:center;-webkit-tap-highlight-color:transparent}',
      '.kgive-panel{position:relative;width:100%;max-width:620px;max-height:92vh;max-height:92dvh;display:flex;flex-direction:column;background:#0b1526;color:#e9effb;border:1px solid #22324e;border-radius:20px 20px 0 0;box-shadow:0 -18px 60px rgba(0,0,0,.55);overflow:hidden;font:16px/1.5 "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif;text-align:left}',
      '.kgive-panel:focus{outline:none}',
      '@media (min-width:700px){.kgive-scrim{align-items:center;padding:20px}.kgive-panel{border-radius:20px;max-height:88vh}}',
      '.kgive-hd{flex:none;display:flex;align-items:center;gap:10px;padding:13px 16px;border-bottom:1px solid #22324e;background:#0f1c30}',
      '.kgive-hd b{flex:1;font-size:20px;font-weight:900;letter-spacing:-.3px;color:#fff}',
      '.kgive-hd b:before{content:"";display:inline-block;width:10px;height:10px;border-radius:50%;background:#ff6b00;margin-right:9px;vertical-align:2px}',
      '.kgive-x{flex:none;width:46px;height:46px;border:1px solid #2b3f63;border-radius:13px;background:#182642;color:#e9effb;font-size:19px;font-weight:800;line-height:1;font-family:inherit;cursor:pointer}',
      '.kgive-bd{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:14px 16px 18px}',
      '.kgive-ph label{display:block;font-size:13.5px;font-weight:800;color:#b9c7db;margin:0 0 5px}',
      '.kgive-ph label em{font-style:normal;color:#8fa0b8;font-weight:600}',
      '.kgive-ph input{width:100%;min-height:48px;padding:10px 13px;border:1px solid #2b3f63;border-radius:12px;background:#12203a;color:#e9effb;font:inherit;font-size:17px}',
      '.kgive-ph input::placeholder{color:#7f90aa}',
      '.kgive-ph p{margin:5px 0 0;font-size:12.5px;color:#8fa0b8}',
      '.kgive-pre{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:14px 0 2px}',
      '.kgive-pre span{flex:0 0 100%;font-size:12.5px;font-weight:800;color:#b9c7db;margin:0 0 1px}',
      '.kgive-pre button{min-height:42px;padding:0 14px;border:1px solid #33496d;border-radius:99px;background:#12203a;color:#e9effb;font-family:inherit;font-weight:800;font-size:14.5px;line-height:1.2;cursor:pointer}',
      '.kgive-pre button[aria-pressed="true"]{background:#ff6b00;border-color:#ff6b00;color:#101010}',
      '.kgive-cat h3{display:flex;align-items:center;gap:7px;margin:18px 0 7px;font-size:15px;font-weight:900;color:#fff}',
      '.kgive-cat h3 i{font-style:normal;color:#ffa347}',
      '.kgive-it{border:1px solid #22324e;border-radius:14px;background:#0f1c30;padding:10px 12px;margin:0 0 8px}',
      '.kgive-it.off{opacity:.62}',
      '.kgive-chk{display:flex;gap:10px;align-items:flex-start;margin:0;cursor:pointer}',
      '.kgive-chk input{flex:none;width:24px;height:24px;min-height:0;margin:1px 0 0;accent-color:#ff6b00}',
      '.kgive-tx{flex:1;min-width:0}',
      '.kgive-tx b{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:16.5px;font-weight:800;line-height:1.35;color:#fff}',
      '.kgive-tx i{display:block;font-style:normal;font-size:13.5px;line-height:1.45;color:#b9c7db;margin-top:1px}',
      '.kgive-badge{flex:none;font-style:normal;font-size:11.5px;font-weight:800;color:#b9c7db;border:1px solid #3a4e74;border-radius:99px;padding:1px 8px;line-height:1.5}',
      '.kgive-badge.soon{color:#e0b25a;border-color:#7a6330}',
      '.kgive-go{display:flex;align-items:center;gap:6px;margin-top:8px;padding-left:34px}',
      '.kgive-go span{font-size:12.5px;font-weight:700;color:#8fa0b8;margin-right:auto}',
      '.kgive-go a,.kgive-go button{display:inline-flex;align-items:center;justify-content:center;min-height:42px;padding:0 15px;border-radius:11px;border:1px solid #33496d;background:#182642;color:#e9effb;font-family:inherit;font-weight:800;font-size:14.5px;line-height:1.2;text-decoration:none;cursor:pointer;white-space:nowrap}',
      '.kgive-go a[data-kg-kind="sms"]{border-color:#ff6b00;color:#ffb877}',
      '.kgive-go .dis{opacity:.42;cursor:not-allowed}',
      '.kgive-ft{flex:none;display:flex;align-items:center;gap:8px;padding:10px 16px calc(12px + env(safe-area-inset-bottom));border-top:1px solid #22324e;background:#0f1c30}',
      '.kgive-ft span{flex:1;font-size:13px;font-weight:800;color:#b9c7db}',
      '.kgive-ft a,.kgive-ft button{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 14px;border-radius:13px;border:1px solid #33496d;background:#182642;color:#e9effb;font-family:inherit;font-weight:900;font-size:15px;line-height:1.2;text-decoration:none;cursor:pointer;white-space:nowrap}',
      '.kgive-ft a[data-kg-bulk="sms"]{border-color:#ff6b00;color:#ffb877}',
      '.kgive-ft .pri{background:#ff6b00;border-color:#ff6b00;color:#101010}',
      '.kgive-ft .dis{opacity:.42;cursor:not-allowed}',
      '.kgive-toast{position:absolute;left:16px;right:16px;bottom:82px;margin:auto;max-width:480px;padding:12px 14px;border-radius:14px;background:#e9effb;color:#0b1526;font-size:15px;font-weight:800;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,.4);z-index:2}'
    ].join('\n');
  }

  function build() {
    var st = d.getElementById('kgiveStyle');
    if (!st) {
      st = d.createElement('style'); st.id = 'kgiveStyle'; st.textContent = css();
      (d.head || d.documentElement).appendChild(st);
    }
    root = d.createElement('div');
    root.id = 'kgiveRoot';
    root.hidden = true;
    root.innerHTML = html();
    d.body.appendChild(root);
    panel = root.querySelector('.kgive-panel');
    phoneEl = root.querySelector('#kgivePhone');

    root.addEventListener('click', onClick);
    root.addEventListener('change', onChange);
    phoneEl.addEventListener('input', function () {
      lsSet(PHONE_KEY, phoneEl.value.trim());
      refresh();
    });
  }

  function onClick(e) {
    var t = e.target;
    if (t.closest('.kgive-x') || (t.dataset && t.dataset.kgScrim)) { close(); return; }
    var p = t.closest('[data-kg-preset]');
    if (p) { applyPreset(p.getAttribute('data-kg-preset')); return; }
    var k = t.closest('[data-kg-kakao]');
    if (k) {
      var kf = findItem(k.getAttribute('data-kg-kakao'));
      if (!kf) return;
      if (isPending(kf.item)) { toast('아직 준비 중이에요.'); return; }
      sendKakao(buildText([kf]));
      return;
    }
    var s = t.closest('[data-kg-sms]');
    if (s) {
      if (s.getAttribute('aria-disabled') === 'true' || !s.getAttribute('href')) {
        e.preventDefault(); toast('아직 준비 중이에요.'); return;
      }
      toast('문자 앱이 열려요. 보낼 분을 확인해 주세요.');
      return;
    }
    var b = t.closest('[data-kg-bulk]');
    if (b) {
      var list = selectedList();
      if (!list.length) { e.preventDefault(); toast('보낼 항목을 먼저 체크해 주세요.'); return; }
      if (b.getAttribute('data-kg-bulk') === 'kakao') {
        sendKakao(buildText(list)); return;
      }
      if (b.getAttribute('aria-disabled') === 'true' || !b.getAttribute('href')) { e.preventDefault(); return; }
      toast('문자 앱이 열려요. 보낼 분을 확인해 주세요.');
      return;
    }
  }

  function onChange(e) {
    var ck = e.target.closest('[data-kg-ck]');
    if (!ck) return;
    var id = ck.getAttribute('data-kg-ck');
    if (ck.checked) sel.add(id); else sel.delete(id);
    refresh();
  }

  function selectedList() {
    var out = [];
    CATS.forEach(function (c) {
      c.items.forEach(function (it) { if (sel.has(it.id)) out.push({ cat: c, item: it }); });
    });
    return out;
  }

  function setSend(el, on, href) {
    if (!el) return;
    if (on) {
      el.removeAttribute('aria-disabled');
      el.classList.remove('dis');
      el.setAttribute('tabindex', '0');
      if (href) el.setAttribute('href', href); else el.removeAttribute('href');
    } else {
      el.setAttribute('aria-disabled', 'true');
      el.classList.add('dis');
      el.setAttribute('tabindex', '-1');
      el.removeAttribute('href');
    }
  }

  function applyPreset(pid) {
    var p = null;
    PRESETS.forEach(function (x) { if (x.id === pid) p = x; });
    if (!p) return;
    var ids = p.ids.filter(function (id) { var f = findItem(id); return f && isSelectable(f.item); });
    if (!ids.length) { toast(p.label + ' 항목이 아직 준비 중이에요.'); return; }
    var same = selectedList().length === ids.length && ids.every(function (id) { return sel.has(id); });
    sel.clear();
    if (!same) ids.forEach(function (id) { sel.add(id); });
    refresh();
  }

  function refresh() {
    if (!root) return;
    var list = selectedList();
    var cnt = root.querySelector('#kgiveCnt');
    if (cnt) cnt.textContent = '고른 것 ' + list.length + '개';

    PRESETS.forEach(function (p) {
      var btn = root.querySelector('[data-kg-preset="' + p.id + '"]');
      if (!btn) return;
      var on = list.length === p.ids.length && p.ids.every(function (id) { return sel.has(id); });
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    var ph = phoneEl ? phoneEl.value : '';
    allItems().forEach(function (x) {
      var it = x.item, ok = isSelectable(it);
      var a = root.querySelector('[data-kg-sms="' + it.id + '"]');
      setSend(a, ok, ok ? smsHref(ph, buildText([x])) : '');
      var kb = root.querySelector('[data-kg-kakao="' + it.id + '"]');
      if (kb) {
        kb.disabled = false;
        kb.classList.toggle('dis', !ok);
        kb.setAttribute('aria-disabled', ok ? 'false' : 'true');
      }
      var ck = root.querySelector('[data-kg-ck="' + it.id + '"]');
      if (ck) { ck.disabled = !ok; if (!ok) { sel.delete(it.id); ck.checked = false; } else { ck.checked = sel.has(it.id); } }
      var box = root.querySelector('[data-kg-item="' + it.id + '"]');
      if (box) box.classList.toggle('off', !ok);
      var bg = root.querySelector('[data-kg-badge="' + it.id + '"]');
      if (bg) bg.hidden = ok;
    });

    var bsms = root.querySelector('#kgiveBulkSms');
    var bkak = root.querySelector('[data-kg-bulk="kakao"]');
    setSend(bsms, list.length > 0, list.length ? smsHref(ph, buildText(list)) : '');
    if (bkak) {
      bkak.classList.toggle('dis', !list.length);
      bkak.setAttribute('aria-disabled', list.length ? 'false' : 'true');
    }
  }

  function toast(msg) {
    if (!root) return;
    var t = root.querySelector('.kgive-toast');
    if (!t) return;
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2800);
  }

  function open(opts) {
    if (!isMaster()) return false;
    if (!root) build();
    if (!root.hidden) { refresh(); return true; }
    root.hidden = false;
    prevOverflow = d.documentElement.style.overflow;
    d.documentElement.style.overflow = 'hidden';
    try { phoneEl.value = lsGet(PHONE_KEY) || phoneEl.value || ''; } catch (e) {}
    if (opts && opts.preset) applyPreset(opts.preset);
    refresh();
    try { panel.focus({ preventScroll: true }); } catch (e) { panel.focus(); }
    return true;
  }

  function close() {
    if (!root || root.hidden) return;
    root.hidden = true;
    d.documentElement.style.overflow = prevOverflow == null ? '' : prevOverflow;
    prevOverflow = null;
  }

  /* ---------- 문 여는 단추([data-kts-give]) · Esc · 로그아웃 ---------- */
  d.addEventListener('click', function (e) {
    var g = e.target.closest ? e.target.closest('[data-kts-give]') : null;
    if (!g) return;
    e.preventDefault();
    if (!open()) { try { w.location.href = '/give/'; } catch (err) {} }
  });
  d.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && root && !root.hidden) close();
  });
  d.addEventListener('kts:master', function (e) {
    if (e && e.detail && e.detail.on === false) close();
  });

  w.KTSGive = {
    open: open,
    close: close,
    isOpen: function () { return !!(root && !root.hidden); },
    catalog: CATS,
    presets: PRESETS,
    buildText: buildText,
    smsHref: smsHref
  };
})(window, document);
