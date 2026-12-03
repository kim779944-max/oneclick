/* ==========================================================================
   물건표 골드 스튜디오 (383번) — 2026-12-02
   · 매물장(kts_bc_items)의 매물을 열어 사진만 넣으면 한 장이 완성된다.
   · 사진 1~6장은 정해진 모자이크, 0장이면 지적항공도 + 일반지도/지적도로 마감.
   · 글자를 톡 누르면 그 자리에서 고치고, 저장하면 화면이 그대로 새로 그려진다.
   · 미리보기에서 확대(핀치·버튼) → 글자 터치 수정 → 이미지(PNG)·PDF 저장.
   ========================================================================== */
(function () {
  'use strict';
  var G = window.KTS_GOLD;
  var $ = function (s) { return document.querySelector(s); };
  var STATE = 'kts_poster_last';
  var IT = null, M = null, orient = 'land', scale = 1, zoom = 1, pvOpen = false;

  function LS(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function LSSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function qs(k) { var m = location.search.match(new RegExp('[?&]' + k + '=([^&]*)')); return m ? decodeURIComponent(m[1]) : ''; }
  function toast(msg, ms) {
    var t = $('#toast'); if (!t) return;
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('on'); }, ms || 2600);
  }
  function me() {
    try { return (window.KTSProfile && KTSProfile.me()) || LS('kts_bc_me', {}) || {}; } catch (e) { return LS('kts_bc_me', {}) || {}; }
  }
  function saveMe(p) { LSSet('kts_bc_me', p); }

  /* ---------------- 매물 읽기·저장 ---------------- */
  function items() { return LS('kts_bc_items', []) || []; }
  function findItem(id) { var l = items(); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
  function saveItem() {
    var l = items(), hit = -1;
    for (var i = 0; i < l.length; i++) if (l[i].id === IT.id) hit = i;
    if (hit >= 0) l[hit] = IT; else l.unshift(IT);
    LSSet('kts_bc_items', l.slice(0, 200));
  }
  function demo() {
    return {
      id: 'demo_gold', createdAt: Date.now(), starred: true, demo: 1,
      title: '옥천 금구리 64-28 코너스톤', subtitle: '2018년 준공 · 철근콘크리트구조 4층 · 1층 상가 2실 + 1.5룸 6실 + 4층 복층 3실',
      addr: '충북 옥천군 옥천읍 금구리 64-28', kind: '단독주택',
      areaM2: 199, areaP: 60, buildM2: 339.1, price: 750000000, loan: 180000000,
      deposit: 126000000, monthly: 3050000, realInvest: 444000000,
      tags: ['도로접', '평지', '내진설계'],
      photos: ['../bizcard/img/sample_house.jpg', '../bizcard/img/bldg.jpg', '../bizcard/img/sample_land.jpg'],
      lat: 36.3006, lon: 127.5713,
      gb: {
        char: { lndcgrCodeNm: '대', lndpclAr: 199, roadSideCodeNm: '세로한면(가)', tpgrphHgCodeNm: '평지', pblntfPclnd: 385400 },
        use: [{ nm: '제1종일반주거지역' }],
        price: { pblntfPclnd: 385400 },
        bld: { st: 'OK', items: [{ mainPurpsCdNm: '단독주택', strctCdNm: '철근콘크리트구조', grndFlrCnt: 4, totArea: 339.1, useAprDay: '2018-05-01' }] }
      },
      leaseText: [
        '1층 상가 1호 500/30', '1층 상가 2호 500/30', '201호 500/35', '202호 500/35',
        '203호 전세 6,000', '301호 300/35', '302호 500/35', '303호 2,000/20',
        '401호 500/35', '402호 300/30', '403호 1,000/20'
      ].join('\n'),
      sections: { right: 0, tx: 1, appraisal: 0 }
    };
  }

  /* ---------------- 그리기 ---------------- */
  function buildModel() { if (IT.photos) IT.photos = IT.photos.filter(Boolean).slice(0, 6); M = G.model(IT, me()); }
  function render() {
    buildModel();
    var wrap = $('#pwrap');
    var P = G.plan(M, orient);
    wrap.innerHTML = G.dom(M, orient);
    var paper = wrap.firstChild;
    var avail = Math.max(280, ($('#stage').clientWidth || 380) - 20);
    scale = Math.min(1, avail / P.W);
    paper.style.transform = 'scale(' + scale + ')';
    paper.style.transformOrigin = 'top left';
    wrap.style.width = Math.round(P.W * scale) + 'px';
    wrap.style.height = Math.round(P.H * scale) + 'px';
    bindEdits(wrap);
    bindSlots(wrap);
    if (pvOpen) renderPv();
  }
  function renderPv() {
    var stage = $('#pvStage');
    if (!stage) return;
    var P = G.plan(M, orient);
    stage.innerHTML = G.dom(M, orient);
    var avail = Math.max(240, ($('#pvScroll').clientWidth || 380) - 20);
    var fit = avail / P.W;
    var s = fit * zoom;
    var paper = stage.firstChild;
    paper.style.transform = 'scale(' + s + ')';
    paper.style.transformOrigin = 'top left';
    stage.style.width = Math.round(P.W * s) + 'px';
    stage.style.height = Math.round(P.H * s) + 'px';
    $('#pvPct').textContent = Math.round(zoom * 100) + '%';
    bindEdits(stage);
  }

  /* ---------------- 글자 그 자리 수정 ---------------- */
  function fieldOf(key) {
    if (key === 'title') return IT.title || '';
    if (key === 'addr') return IT.addr || '';
    if (key === 'point') return IT.point || (IT.tags || []).join(' · ');
    if (key === 'price') return IT.price ? G.won(IT.price) : '';
    if (key === 'loan') return IT.loan ? G.won(IT.loan) : '';
    if (key === 'deposit') return IT.deposit ? G.won(IT.deposit) : '';
    if (key === 'monthly') return IT.monthly ? G.won(IT.monthly) : '';
    if (key === 'invest') return IT.realInvest ? G.won(IT.realInvest) : '';
    if (key === 'phone') return me().phone || '';
    if (key === 'lease') {
      if (IT.leaseText) return IT.leaseText;
      var L = G.leasesOf(IT);
      return L.rows.map(function (r) { return r.room + ' ' + r.deposit + '/' + r.rent; }).join('\n');
    }
    return '';
  }
  function applyField(key, v) {
    var money = G.parseMoney(v);
    if (key === 'title') IT.title = v.trim();
    else if (key === 'addr') {
      var old = IT.addr;
      IT.addr = v.trim();
      if (old !== IT.addr) { IT.gb = null; IT.gbSt = 'none'; IT.lat = null; IT.lon = null; IT.map = ''; IT.cad = ''; IT.jijukAir = ''; }
    }
    else if (key === 'point') IT.point = v.trim();
    else if (key === 'price') { if (money) IT.price = money; else if (!v.trim()) IT.price = null; }
    else if (key === 'loan') { IT.loan = money || null; }
    else if (key === 'deposit') { IT.deposit = money || null; }
    else if (key === 'monthly') { IT.monthly = money || null; }
    else if (key === 'invest') { IT.realInvest = money || null; }
    else if (key === 'phone') { var p = me(); p.phone = v.trim(); saveMe(p); }
    else if (key === 'lease') {
      IT.leaseText = v;
      delete IT.leases;
      var rows = G.parseLeaseText(v).filter(function (r) { return r.deposit != null; });
      if (rows.length) {
        var sd = 0, sr = 0;
        rows.forEach(function (r) { sd += r.deposit || 0; sr += r.rent || 0; });
        IT.deposit = sd * 1e4; IT.monthly = sr * 1e4;
      }
    }
    saveItem();
  }
  var edKey = null;
  function bindEdits(root) {
    Array.prototype.forEach.call(root.querySelectorAll('[data-edit]'), function (el) {
      el.addEventListener('click', function (ev) {
        ev.preventDefault(); ev.stopPropagation();
        openEditor(el, el.getAttribute('data-edit'));
      });
    });
  }
  function openEditor(el, key) {
    var r = el.getBoundingClientRect();
    var box = $('#edov'), ta = $('#edta'), hint = $('#edHint');
    var P = G.plan(M, orient);
    var s = pvOpen ? (zoom * (($('#pvScroll').clientWidth - 20) / P.W)) : scale;
    var fs = Math.max(13, Math.min(26, parseFloat(getComputedStyle(el).fontSize) * s));
    var w = Math.max(180, Math.min(window.innerWidth - 24, Math.max(r.width, 220) + 8));
    var multi = (key === 'lease');
    var h = multi ? Math.min(window.innerHeight * 0.42, 190) : Math.max(40, Math.min(window.innerHeight * 0.3, r.height + 16));
    ta.value = fieldOf(key);
    ta.style.fontSize = fs + 'px';
    ta.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left - 4)) + 'px';
    ta.style.top = Math.max(8, Math.min(window.innerHeight - h - 60, r.top - 4)) + 'px';
    ta.style.width = w + 'px';
    ta.style.height = h + 'px';
    box.hidden = false;
    hint.textContent = multi
      ? '줄마다 「호실 보증금/월세」(만원) — 예) 201호 500/35 · 203호 전세 6,000 · 바깥을 누르면 저장됩니다'
      : (/(price|loan|deposit|monthly|invest)/.test(key) ? '금액은 「7억 5,000만」처럼 쓰거나 「75000」(만원)으로 써도 됩니다' : '고친 뒤 바깥을 누르면 저장되고 미리보기가 바로 새로 그려집니다');
    edKey = key;
    ta.focus();
    try { ta.select(); } catch (e) { }
    ta.oninput = function () {
      applyField(key, ta.value);
      clearTimeout(openEditor._t);
      openEditor._t = setTimeout(function () { redraw(false); }, 220);
    };
    ta.onblur = closeEditor;
    ta.onkeydown = function (e) {
      if (e.key === 'Escape') { e.preventDefault(); ta.onblur = null; closeEditor(); }
      if (e.key === 'Enter' && !e.shiftKey && !multi) { e.preventDefault(); ta.blur(); }
    };
    box.onclick = function (e) { if (e.target === box) ta.blur(); };
  }
  function closeEditor() {
    var box = $('#edov'); if (!box || box.hidden) return;
    var ta = $('#edta');
    if (edKey) applyField(edKey, ta.value);
    ta.oninput = ta.onblur = ta.onkeydown = null;
    box.hidden = true; edKey = null;
    redraw(true);
  }
  function redraw(saved) {
    var sc = $('#pvScroll') ? $('#pvScroll').scrollTop : 0;
    render();
    if (pvOpen) { try { $('#pvScroll').scrollTop = sc; } catch (e) { } }
    if (saved) toast('고친 내용으로 다시 그렸습니다');
  }

  /* ---------------- 사진 칸 눌러 바꾸기 ---------------- */
  function bindSlots(root) {
    Array.prototype.forEach.call(root.querySelectorAll('.pb-slot'), function (el) {
      el.style.cursor = 'pointer';
      el.addEventListener('click', function (ev) {
        ev.preventDefault(); ev.stopPropagation();
        var slot = el.getAttribute('data-slot');
        var inp = document.createElement('input');
        inp.type = 'file'; inp.accept = 'image/*';
        inp.addEventListener('change', function () {
          var f = inp.files && inp.files[0]; if (!f) return;
          shrink(f, function (data) {
            if (/^photo:/.test(slot)) {
              var i = parseInt(slot.split(':')[1], 10) || 0;
              while (IT.photos.length <= i) IT.photos.push('');
              IT.photos[i] = data;
            } else if (slot === 'cad') { IT.cad = data; }
            else if (slot === 'jijukair') { IT.jijukAir = data; }
            saveItem(); redraw(); toast('그림을 바꿨습니다');
          });
        });
        inp.click();
      });
    });
  }
  function shrink(file, cb) {
    var fr = new FileReader();
    fr.onload = function () {
      var im = new Image();
      im.onload = function () {
        var max = 1500, s = Math.min(1, max / Math.max(im.width, im.height));
        var c = document.createElement('canvas');
        c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        var data = fr.result;
        try { data = c.toDataURL('image/jpeg', 0.86); } catch (e) { }
        cb(data);
      };
      im.onerror = function () { cb(fr.result); };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  }

  /* ---------------- 이미지 · PDF ---------------- */
  function fileName() {
    var t = String(IT.title || '물건표').replace(/[\\/:*?"<>|]/g, '').slice(0, 24);
    return t + (orient === 'port' ? '_세로' : '_가로');
  }
  function savePng() {
    toast('이미지를 만드는 중…', 4000);
    G.renderCanvas(M, orient, 2).then(function (cv) {
      cv.toBlob(function (b) {
        if (!b) { toast('저장하지 못했습니다'); return; }
        var url = URL.createObjectURL(b);
        var a = document.createElement('a');
        a.href = url; a.download = fileName() + '.png';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { } }, 6000);
        toast('PNG를 저장했습니다 — 카톡·문자로 그대로 보내세요', 3400);
      }, 'image/png');
    }).catch(function () { toast('이미지를 만들지 못했습니다 — 사진을 줄여 다시 시도해 주세요', 3600); });
  }
  function savePdf() {
    toast('PDF를 만드는 중…', 4000);
    G.renderCanvas(M, orient, 2).then(function (cv) {
      var data = cv.toDataURL('image/png');
      var wmm = 297, hmm = orient === 'port' ? 297 : 167;
      var w = window.open('', '_blank');
      if (!w) { toast('팝업이 막혔습니다 — PNG로 저장해 주세요', 3200); return; }
      w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>' + fileName() + '</title>'
        + '<style>@page{size:' + wmm + 'mm ' + hmm + 'mm;margin:0}html,body{margin:0;padding:0}'
        + 'img{width:' + wmm + 'mm;height:' + hmm + 'mm;object-fit:contain;display:block}</style></head>'
        + '<body><img src="' + data + '"></body></html>');
      w.document.close();
      setTimeout(function () { try { w.focus(); w.print(); } catch (e) { } }, 700);
      toast('인쇄 창에서 「PDF로 저장」을 고르세요', 3600);
    });
  }

  /* ---------------- 미리보기 ---------------- */
  function openPv() {
    pvOpen = true; zoom = 1;
    $('#pv').hidden = false;
    renderPv();
    $('#pvScroll').scrollTop = 0;
  }
  function closePv() {
    pvOpen = false; $('#pv').hidden = true;
    render();
  }
  function paintZoom() {
    var P = G.plan(M, orient);
    var avail = Math.max(240, ($('#pvScroll').clientWidth || 380) - 20);
    var s = (avail / P.W) * zoom;
    var paper = $('#pvStage').firstChild;
    if (!paper) return;
    paper.style.transform = 'scale(' + s + ')';
    $('#pvStage').style.width = Math.round(P.W * s) + 'px';
    $('#pvStage').style.height = Math.round(P.H * s) + 'px';
    $('#pvPct').textContent = Math.round(zoom * 100) + '%';
  }

  /* ---------------- 도구 시트 ---------------- */
  function openTools() {
    var b = $('#shBody');
    var h = '';
    h += '<div class="grp"><b>사진 (1~6장 · 앞의 1장이 대표)</b><div class="row">'
      + '<label class="btn sm file">사진 넣기<input type="file" id="tPhoto" accept="image/*" multiple></label>'
      + (IT.photos && IT.photos.length ? '<button class="btn sm" id="tPhotoClear">사진 비우기</button>' : '')
      + '</div><p class="note">올린 사진은 잘라내지 않고 원본 비율 그대로 담습니다. 1장이면 꽉, 2~6장이면 모자이크로 자동 배치되고, 0장이면 지적항공도 + 일반지도/지적도로 마감합니다.</p></div>';

    h += '<div class="grp"><b>임대차 직접 입력 (382번)</b>'
      + '<div class="two">'
      + '<div class="inp"><span>보증금 총액(만원)</span><input id="tDep" type="number" inputmode="numeric" value="' + (IT.deposit ? Math.round(IT.deposit / 1e4) : '') + '"></div>'
      + '<div class="inp"><span>월세 총액(만원)</span><input id="tMon" type="number" inputmode="numeric" value="' + (IT.monthly ? Math.round(IT.monthly / 1e4) : '') + '"></div>'
      + '</div>'
      + '<div class="inp"><span>층별 임대차 (줄바꿈으로 한 줄에 한 실) — 예) 201호 500/35 · 203호 전세 6,000</span>'
      + '<textarea id="tLease" placeholder="1층 상가 1호 500/30&#10;201호 500/35&#10;203호 전세 6,000">' + G.esc(fieldOf('lease')) + '</textarea></div>'
      + '<div class="row"><button class="btn sm main" id="tLeaseSave">임대차 저장</button></div>'
      + '<p class="note">층별 표가 없어도 보증금·월세 총액만 있으면 물건표 03에 반드시 표시됩니다.</p></div>';

    h += '<div class="grp"><b>가격 · 융자</b><div class="two">'
      + '<div class="inp"><span>매매가(만원)</span><input id="tSale" type="number" inputmode="numeric" value="' + (IT.price ? Math.round(IT.price / 1e4) : '') + '"></div>'
      + '<div class="inp"><span>융자 승계(만원)</span><input id="tLoan" type="number" inputmode="numeric" value="' + (IT.loan ? Math.round(IT.loan / 1e4) : '') + '"></div>'
      + '</div><p class="note">실투자금은 매매가 − 융자 − 보증금 합계로 자동 계산됩니다.</p></div>';

    h += '<div class="grp"><b>4대 공부 · 위치 그림 (374번)</b><div class="row">'
      + '<button class="btn sm" id="tGongbu">4대 공부 다시 받기</button>'
      + '<button class="btn sm" id="tCad">지적도 다시 받기</button>'
      + '<button class="btn sm" id="tSat">위성사진 다시 받기</button></div>'
      + '<p class="note">' + (IT.gb && IT.gb.char ? '지금 ' + G.esc(IT.gb.char.lndcgrCodeNm || '토지') + ' · ' + G.esc((IT.gb.char.lndpclAr || '') + '㎡') : '아직 4대 공부를 받지 않았습니다') + '</p></div>';

    var list = items();
    if (list.length) {
      h += '<div class="grp"><b>매물장에서 가져오기</b><div class="inp"><select id="tItem"><option value="">— 매물 고르기 —</option>';
      list.forEach(function (it) {
        h += '<option value="' + G.esc(it.id) + '"' + (it.id === IT.id ? ' selected' : '') + '>' + G.esc((it.title || '매물') + ' · ' + (it.addr || '')) + '</option>';
      });
      h += '</select></div></div>';
    }

    h += '<div class="grp"><div class="row"><button class="btn sm" id="tNew">문자·주소로 새 매물</button>'
      + '<button class="btn sm" id="tDemo">예시로 보기</button></div></div>';
    b.innerHTML = h;

    var tp = $('#tPhoto');
    if (tp) tp.addEventListener('change', function () { addPhotos(this.files); });
    var pc = $('#tPhotoClear');
    if (pc) pc.addEventListener('click', function () { IT.photos = []; saveItem(); redraw(); openTools(); });
    var sv = $('#tLeaseSave');
    if (sv) sv.addEventListener('click', function () {
      var d = parseFloat(($('#tDep').value || '').replace(/[^\d.]/g, ''));
      var m = parseFloat(($('#tMon').value || '').replace(/[^\d.]/g, ''));
      var txt = $('#tLease').value;
      IT.deposit = isFinite(d) && d > 0 ? Math.round(d) * 1e4 : null;
      IT.monthly = isFinite(m) && m > 0 ? Math.round(m) * 1e4 : null;
      IT.leaseText = txt;
      delete IT.leases;
      var rows = G.parseLeaseText(txt).filter(function (r) { return r.deposit != null; });
      if (rows.length) {
        var sd = 0, sr = 0;
        rows.forEach(function (r) { sd += r.deposit || 0; sr += r.rent || 0; });
        IT.deposit = sd * 1e4; IT.monthly = sr * 1e4;
      }
      saveItem(); redraw(); toast('임대차를 저장했습니다 — 02·03에 바로 반영됐습니다', 3000); openTools();
    });
    ['tSale', 'tLoan'].forEach(function (id) {
      var el = $('#' + id);
      if (!el) return;
      el.addEventListener('change', function () {
        var n = parseFloat(el.value);
        if (id === 'tSale') IT.price = isFinite(n) && n > 0 ? Math.round(n) * 1e4 : null;
        if (id === 'tLoan') { IT.loan = isFinite(n) && n > 0 ? Math.round(n) * 1e4 : null; IT.realInvest = null; }
        saveItem(); redraw();
      });
    });
    var gbBtn = $('#tGongbu');
    if (gbBtn) gbBtn.addEventListener('click', function () { closeTools(); lookupGb(true); });
    var cadB = $('#tCad');
    if (cadB) cadB.addEventListener('click', function () {
      if (!IT.lat || !IT.lon) { toast('주소로 4대 공부를 먼저 받아 주세요'); return; }
      IT.cad = KTS_GB.cadUrl(IT.lat, IT.lon); IT.map = KTS_GB.mapUrl(IT.lat, IT.lon);
      IT.jijukAir = KTS_GB.jijukAirUrl(IT.lat, IT.lon, 1400, 940, 17);
      saveItem(); redraw(); toast('지적도·지적항공도를 다시 받았습니다');
    });
    var satB = $('#tSat');
    if (satB) satB.addEventListener('click', function () {
      if (!IT.lat || !IT.lon) { toast('주소로 4대 공부를 먼저 받아 주세요'); return; }
      IT.map = KTS_GB.mapUrl(IT.lat, IT.lon);
      saveItem(); redraw(); toast('위성사진을 다시 받았습니다');
    });
    var sel = $('#tItem');
    if (sel) sel.addEventListener('change', function () {
      if (!this.value) return;
      var it = findItem(this.value);
      if (!it) { toast('매물을 찾지 못했습니다'); return; }
      IT = it; LSSet(STATE, IT.id);
      closeTools(); redraw(); toast('매물을 불러왔습니다');
    });
    $('#tNew').addEventListener('click', function () { closeTools(); openEntry(); });
    $('#tDemo').addEventListener('click', function () { IT = demo(); saveItem(); closeTools(); redraw(); toast('예시 물건표입니다'); });
    $('#sheet').hidden = false;
  }
  function closeTools() { $('#sheet').hidden = true; }

  /* 389번 — 사진은 줄이는 데 걸리는 시간이 제각각이라, 끝난 순서(push)가 아니라
     고른 순서(인덱스) 자리에 넣고 모두 끝난 뒤 한 번에 붙인다. 앞의 1장이 대표 사진. */
  function shrinkAll(files, max, done) {
    var list = Array.prototype.slice.call(files || []).slice(0, Math.max(0, max));
    var out = new Array(list.length), left = list.length;
    if (!left) { done([]); return; }
    list.forEach(function (f, i) {
      shrink(f, function (data) {
        out[i] = data || '';
        if (--left <= 0) done(out.filter(Boolean));
      });
    });
  }
  function addPhotos(files) {
    IT.photos = (IT.photos || []).filter(Boolean);
    var room = 6 - IT.photos.length;
    if (room <= 0 || !(files && files.length)) { toast('사진은 6장까지 넣습니다'); return; }
    shrinkAll(files, room, function (list) {
      IT.photos = IT.photos.concat(list).slice(0, 6);
      saveItem(); redraw(); openTools();
      toast('사진을 넣었습니다 — ' + IT.photos.length + '장 배치로 자동 정리됐습니다');
    });
  }

  /* ---------------- 4대 공부 ---------------- */
  function lookupGb() {
    if (!IT.addr) { toast('주소를 먼저 넣어 주세요'); return; }
    if (!window.KTS_GB) return;
    toast('4대 공부를 받는 중…', 5000);
    KTS_GB.lookup(IT.addr, (IT.lat && IT.lon) ? { lat: IT.lat, lon: IT.lon } : null, { hosil: IT.hosil || [] })
      .then(function (gb) {
        if (!gb) { toast('4대 공부를 받지 못했습니다 — 주소를 확인해 주세요'); return; }
        IT.gbSt = gb.st || 'none';
        IT.gb = gb;
        if (gb.lat) IT.lat = gb.lat;
        if (gb.lon) IT.lon = gb.lon;
        if (gb.map) IT.map = gb.map;
        if (gb.cad) IT.cad = gb.cad;
        if (gb.jijukAir) IT.jijukAir = gb.jijukAir;
        if (gb.exposM2) IT.exposM2 = gb.exposM2;
        if (gb.hosil && gb.hosil.length) IT.hosil = gb.hosil;
        if (!IT.title && gb.bld && gb.bld.items && gb.bld.items[0] && gb.bld.items[0].bldNm) IT.title = String(gb.bld.items[0].bldNm).trim();
        saveItem(); redraw();
        toast(gb.st === 'OK' ? '4대 공부·지적항공도를 채웠습니다' : '주소는 읽었지만 대장 정보가 비어 있습니다', 3200);
      }).catch(function () { toast('4대 공부를 받지 못했습니다'); });
  }

  /* ---------------- 첫 진입 ---------------- */
  var entryPhotos = [];
  function openEntry() {
    var old = $('#entry'); if (old) old.remove();
    var d = document.createElement('div');
    d.className = 'entry'; d.id = 'entry';
    d.innerHTML = '<div class="en-in">'
      + '<div class="en-hd"><b>물건표 만들기</b><button type="button" class="en-x" id="enX" aria-label="닫기">✕</button></div>'
      + '<p class="en-h">받은 매물 문자를 그대로 붙여넣으세요</p>'
      + '<textarea id="enRaw" spellcheck="false" placeholder="예)&#10;유성 동아온천사우나&#10;대전유성구 봉명동 538-8외 2필지&#10;309호.310호.311호.314호&#10;매가10억&#10;대출4억8천"></textarea>'
      + '<div class="en-or"><span>또는</span></div>'
      + '<input id="enAddr" type="text" placeholder="주소만 넣어도 됩니다 — 대전 유성구 봉명동 538-8 3층 309호" autocomplete="off">'
      + '<div class="en-row"><label class="en-ph">사진 넣기<input type="file" id="enPhoto" accept="image/*" multiple></label>'
      + '<span class="en-cnt" id="enPhCnt">사진 0장 — 없으면 지적항공도</span></div>'
      + '<div class="en-thumbs" id="enThumbs"></div>'
      + '<button type="button" class="en-go" id="enGo">물건표 만들기</button>'
      + '<p class="en-note">주소를 읽어 <b>4대 공부</b>까지 자동으로 붙습니다. 사진이 없으면 항공사진 위에 지적선을 접친 <b>지적항공도</b>와 지도가 칸을 채웁니다.</p>'
      + '<button type="button" class="en-skip" id="enSkip">예시 물건표 먼저 보기</button></div>';
    document.body.appendChild(d);
    entryPhotos = [];
    $('#enPhoto').addEventListener('change', function () {
      var inp = this;
      shrinkAll(inp.files, 6 - entryPhotos.length, function (list) {
        entryPhotos = entryPhotos.concat(list).slice(0, 6);
        paintThumbs();
        try { inp.value = ''; } catch (e) { }
      });
    });
    function paintThumbs() {
      var box = $('#enThumbs');
      box.innerHTML = entryPhotos.map(function (s, i) { return '<span class="en-th"><img src="' + s + '" alt=""><i data-i="' + i + '">✕</i></span>'; }).join('');
      Array.prototype.forEach.call(box.querySelectorAll('i'), function (b) {
        b.addEventListener('click', function () { entryPhotos.splice(+b.getAttribute('data-i'), 1); paintThumbs(); });
      });
      $('#enPhCnt').textContent = entryPhotos.length ? '사진 ' + entryPhotos.length + '장' : '사진 0장 — 없으면 지적항공도';
    }
    $('#enGo').addEventListener('click', entryGo);
    $('#enX').addEventListener('click', function () { d.remove(); });
    $('#enSkip').addEventListener('click', function () { d.remove(); });
    d.addEventListener('click', function (e) { if (e.target === d) d.remove(); });
  }
  function entryGo() {
    var raw = (($('#enRaw') && $('#enRaw').value) || '').trim();
    var addrIn = (($('#enAddr') && $('#enAddr').value) || '').trim();
    if (!raw && !addrIn) { toast('매물 문자나 주소를 넣어 주세요'); return; }
    var p = { addr: addrIn, tags: [] };
    if (raw && window.KTS_PARSE) { try { p = KTS_PARSE.parse(raw); } catch (e) { } }
    if (!p.addr && addrIn) p.addr = addrIn;
    var it = {
      id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      createdAt: Date.now(), starred: false, demo: 0,
      title: p.title || '', addr: p.addr || '', kind: p.kind || '',
      areaM2: p.areaM2 || null, areaP: p.areaP || null, landM2: p.landM2 || null, buildM2: p.buildM2 || null,
      price: p.price || null, deposit: p.deposit || null, monthly: p.monthly || null, loan: p.loan || null,
      realInvest: p.invest || null, tags: p.tags || [], hosil: p.hosil || [],
      photos: entryPhotos.slice(0, 6), lat: null, lon: null, gb: null, gbSt: 'none'
    };
    /* 391번 — 문자 속 임대차 줄(「201 500/35」「203 6000만원 전세」「1층상가 500/30 2」…)을 골라
       층별 표로 넣고, 보증금·월세 합계도 그 표로 맞춘다 */
    if (raw) {
      var lines = G.leaseLinesOf(raw);
      var rows = G.parseLeaseText(lines.join('\n')).filter(function (r) { return r.deposit != null; });
      if (rows.length) {
        it.leaseText = lines.join('\n');
        var sd = 0, sr = 0;
        rows.forEach(function (r) { sd += r.deposit || 0; sr += r.rent || 0; });
        it.deposit = Math.round(sd * 1e4); it.monthly = Math.round(sr * 1e4) || null;
      } else if (p.lease && p.lease.length) {
        it.leases = p.lease.map(function (r) {
          return { room: [r.floor, r.use].filter(Boolean).join(' '), deposit: r.deposit, rent: r.monthly };
        });
      }
    }
    var btn = $('#enGo'); btn.disabled = true; btn.textContent = '주소로 4대 공부 받는 중…';
    var job = (window.KTS_GB && it.addr) ? KTS_GB.lookup(it.addr, null, { hosil: it.hosil }) : Promise.resolve(null);
    job.then(function (gb) {
      if (gb) {
        it.gb = gb; it.gbSt = gb.st || 'none';
        it.lat = gb.lat; it.lon = gb.lon; it.map = gb.map; it.cad = gb.cad; it.jijukAir = gb.jijukAir;
        if (gb.exposM2) it.exposM2 = gb.exposM2;
        if (!it.title) it.title = (gb.bld && gb.bld.items && gb.bld.items[0] && String(gb.bld.items[0].bldNm || '').trim()) || it.kind || String(it.addr || '').split(' ').slice(-2).join(' ');
        if (!it.kind) it.kind = (gb.char && gb.char.lndcgrCodeNm) || '';
      }
      IT = it; saveItem(); LSSet(STATE, IT.id);
      var e = $('#entry'); if (e) e.remove();
      if ((window.innerWidth || 390) < 620) setOrient('port');
      redraw(); toast('물건표를 만들었습니다 — 매물장에도 담았습니다', 3200);
    });
  }

  /* ---------------- 시작 ---------------- */
  function setOrient(o) {
    orient = o === 'port' ? 'port' : 'land';
    Array.prototype.forEach.call(document.querySelectorAll('#oswitch button'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-o') === orient);
    });
    LSSet('kts_poster_orient', orient);
    redraw();
  }
  function boot() {
    /* 388번 — 매물장(bizcard)은 ?item= 으로, 물건장(listing)은 ?id= 으로 연다 — 둘 다 받는다 */
    var id = qs('id') || qs('item');
    var L = items();
    IT = id ? findItem(id) : null;
    if (!IT) {
      var last = LS(STATE, '');
      IT = last ? findItem(last) : null;
    }
    if (!IT) {
      var star = L.filter(function (x) { return x.starred; });
      IT = star[0] || L[0] || null;
    }
    if (!IT) { IT = demo(); saveItem(); }

    orient = LS('kts_poster_orient', (window.innerWidth || 390) < 620 ? 'port' : 'land');
    setOrient(orient);
    LSSet(STATE, IT.id);

    $('#btnBack').addEventListener('click', function () {
      if (history.length > 1) history.back();
      else location.href = '../bizcard/#/list';
    });
    Array.prototype.forEach.call(document.querySelectorAll('#oswitch button'), function (b) {
      b.addEventListener('click', function () { setOrient(b.getAttribute('data-o')); });
    });
    $('#btnPv').addEventListener('click', openPv);
    $('#btnTools').addEventListener('click', openTools);
    $('#shX').addEventListener('click', closeTools);
    $('#sheet').addEventListener('click', function (e) { if (e.target === this) closeTools(); });
    $('#pvClose').addEventListener('click', closePv);
    $('#pvIn').addEventListener('click', function () { zoom = Math.min(3, zoom + 0.2); paintZoom(); });
    $('#pvOut').addEventListener('click', function () { zoom = Math.max(0.5, zoom - 0.2); paintZoom(); });
    $('#pvFit').addEventListener('click', function () { zoom = 1; paintZoom(); });
    $('#pvPng').addEventListener('click', savePng);
    $('#pvPdf').addEventListener('click', savePdf);
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (!$('#edov').hidden) { $('#edta').blur(); return; }
      if (!$('#sheet').hidden) closeTools();
      else if (pvOpen) closePv();
    });
    window.addEventListener('resize', function () {
      clearTimeout(boot._rz);
      boot._rz = setTimeout(function () { redraw(); if (pvOpen) paintZoom(); }, 180);
    });
    var pinch = { d0: 0, z0: 1 };
    var sc = $('#pvScroll');
    sc.addEventListener('touchstart', function (e) {
      if (e.touches.length === 2) {
        pinch.d0 = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        pinch.z0 = zoom;
      }
    }, { passive: true });
    sc.addEventListener('touchmove', function (e) {
      if (e.touches.length === 2 && pinch.d0 > 0) {
        var d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        zoom = Math.max(0.5, Math.min(3, pinch.z0 * d / pinch.d0));
        paintZoom();
        e.preventDefault();
      }
    }, { passive: false });

    if (IT.addr && (!IT.gb || !IT.gb.char)) setTimeout(function () { lookupGb(); }, 600);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
