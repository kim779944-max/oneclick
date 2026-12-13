/* 권리분석 화면 조립 (020) */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s) }, X = KTS_RSHEET, esc = X.esc, n = X.n, SEQ = 0, P = null, G = null, D = blank();
  var LD = '<span class="ld">불러오는 중…</span>', KEY = 'kts_rights_last';
  function blank() { return { ai: null, deed: null, photos: [], lease: '' } }
  function msg(t) { var m = $('#msg'); m.textContent = t || ''; m.className = t ? 'on' : '' }
  function row(k, v) { return '<tr><th>' + k + '</th><td>' + v + '</td></tr>' }
  function thumbs() { $('#th').innerHTML = D.photos.map(function (s) { return '<img src="' + s + '" alt="현장 사진">' }).join('') }
  function gate(x, wait) {
    return '<div class="gate">' + (wait ? '<b class="bd wait">계산 중</b>' : X.bdg(x.v)) + '<b class="n">' + x.name + '</b><p>' +
      (wait ? '자료를 불러오는 중입니다' : esc(x.why) + (x.alt ? '<br>' + esc(x.alt) : '') + (x.flag ? '<br><span class="ld">' + esc(x.flag) + '</span>' : '')) + '</p><em>근거: ' + esc(x.src) + '</em></div>';
  }
  function paint() {
    if (!P) return;
    var done = P.ms != null, st = P._st || {}, S = P.slope;
    G = KTS_GATES.run(P, { plan: $('#plan').value, noLimit: $('#noL').checked });
    var wait = { slope: !st.slope, scale: !st.use, use: !st.use, road: !st.road }, any = wait.slope || wait.use || wait.road;
    $('#bA').textContent = P.short + (any ? '' : ' · 네 관문 중 ' + G.cnt.ok + '개 통과');
    $('#bH').textContent = any ? '자료를 모으고 있습니다' : G.head;
    $('#bR').textContent = any ? '' : '거래 위험: ' + G.risk;
    $('#gates').innerHTML = G.main.map(function (x) { return gate(x, wait[x.id]) }).join('');
    $('#exB').style.display = G.extra.length ? '' : 'none';
    $('#ext').innerHTML = G.extra.map(function (x) { return gate(x, x.id === 'elev' && !st.slope) }).join('');
    function v(x, ok) { return x ? x : ok ? '미확인' : LD }
    $('#gb').innerHTML = row('소재지', esc(P.addr)) + row('지목', v(esc(P.jimok || ''), st.toji)) + row('면적', v(P.area && '<b>' + n(P.area, 1) + '㎡</b>' + X.py(P.area), st.toji)) + row('지적 대조', v(P.area && esc(X.gap(P)), st.toji)) +
      row('공시지가', v(P.jiga && '<b>' + n(P.jiga) + '원/㎡</b> · ' + esc(P.jigaYear || '연도 미확인') + '년 기준<br>총액 ' + X.eok(P.jiga * (P.area || 0)), st.price)) +
      row('용도지역', v(esc(P.zoneMain || ''), st.char)) + row('소유 구분', v(esc(P.owner || ''), st.toji)) + row('도로접면', v(esc(P.roadSide || ''), st.char)) + row('건축물대장', st.bld ? esc(X.bldTxt(P.bld)) : LD) +
      row('이용계획', st.use ? (P.zones ? esc(G.names.join(' · ')) + (G.near.length ? '<br><span class="ld">이웃 경계에만 접함: ' + esc(G.near.join(' · ')) + '</span>' : '') : '미확인') : LD);
    $('#sl').innerHTML = S ? '<table><tbody>' + row('평균', '<b>' + S.mean.toFixed(1) + '°</b> (' + S.pct + '%)') + row('중심 · 최고', S.center.toFixed(1) + '° · ' + S.max.toFixed(1) + '°') + row('15° 이상', S.over15 + '%') + row('25° 이상', '<b>' + S.over25 + '%</b>') + row('표고', S.lo + '~' + S.hi + 'm') + row('향', S.dir + ' ' + S.asp + '°') +
      '</tbody></table><div class="pfs">' + X.prof(S) + '</div><p class="note">공개 수치표고(30m 급)를 필지 안 격자로 계산했습니다. 허가용 수치는 1/5,000 수치지형도로 다시 내야 합니다.</p>' : st.slope ? '경사를 계산하지 못했습니다 — 미확인' : LD;
    $('#rt').innerHTML = (D.deed ? D.deed.map(function (x) { return row(esc(x[0]), esc(x[1])) }).join('') : row('소유·등기', '미확인 — 등기부를 올리면 여섯 줄로 요약합니다')) +
      row('이용 제한', st.use ? (G.limits.length ? esc(G.limits.join(' · ')) + ' (' + G.limits.length + '건)' : P.zones ? '제한 문구 없음' : '미확인') : LD) + row('임대차', esc(D.lease || '입력 없음')) + row('거래 위험', any ? LD : '<b>' + esc(G.risk) + '</b>');
    $('#aiGo').disabled = !done || !!D.busy; $('#a4').disabled = !done;
    if (done) save();
  }
  function save() {
    var p = Object.assign({}, P); delete p.rings; delete p.char; delete p.toji;
    if (p.bld && p.bld.items) p.bld = { st: p.bld.st, items: p.bld.items.slice(0, 9).map(function (i) { return { mainPurpsCdNm: i.mainPurpsCdNm, totArea: i.totArea, grndFlrCnt: i.grndFlrCnt } }) };
    try { sessionStorage.setItem(KEY, JSON.stringify({ P: p, G: G, ai: D.ai, deed: D.deed, photos: D.photos, lease: D.lease, plan: $('#plan').value, noL: $('#noL').checked, at: P.at })) } catch (e) { msg('사진이 커서 A4에 담지 못했습니다. 사진을 줄여 다시 올려 주세요.') }
  }
  function links() {
    var u = encodeURIComponent(P.short);
    $('#lS').href = '/slope/?q=' + u + '&lat=' + P.lat + '&lon=' + P.lon; $('#lG').href = '/gongbu/?q=' + u; $('#lD').href = '/drone/?q=' + u; $('#toSuji').href = '/suji/?q=' + u;
    $('#map').src = KTS_GB.jijukAirUrl(P.lat, P.lon, 800, 500, 17);
  }
  var SAY = { NOADDR: '지번이나 주소를 넣어 주세요.', NOJIBUN: '번지까지 넣어 주세요. 예: 포천시 소흘읍 이동교리 산99', NOT_FOUND: '필지를 찾지 못했습니다. 시·군과 동·리, 번지를 다시 확인해 주세요. 산이면 번지 앞에 「산」을 붙입니다.' };
  function run(q) {
    var seq = ++SEQ; msg(''); $('#out').className = ''; $('#go').disabled = true; $('#go').textContent = '찾는 중'; P = null; D = blank();
    ['#plan', '#lease', '#deed', '#pho'].forEach(function (s) { $(s).value = '' }); $('#noL').checked = false; $('#ai').innerHTML = ''; thumbs(); aiBtn();
    return KTS_RP.find(q, { on: function (s, p) {
      if (seq !== SEQ) return; P = p; p._st = p._st || {}; p._st[s] = 1;
      if (s === 'parcel') { $('#out').className = 'on'; links(); $('#go').textContent = '계산 중' } paint();
    } }).then(function (p) {
      if (seq !== SEQ) return; $('#go').disabled = false; $('#go').textContent = '분석하기';
      if (p.st !== 'OK') { P = null; $('#out').className = ''; msg(SAY[p.st] || '지금 조회가 되지 않습니다. 잠시 뒤 다시 눌러 주세요.'); return }
      try { history.replaceState(null, '', '?q=' + encodeURIComponent(p.q)) } catch (e) { }
      paint();
    });
  }
  /* 해설 — 하루 무료 3건. 다 써도 표와 A4는 그대로 */
  function day() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate() }
  function used() { try { var o = JSON.parse(localStorage.getItem('kts_rights_ai') || '{}'); return o.d === day() ? o.n || 0 : 0 } catch (e) { return 0 } }
  function aiBtn() {
    var b = $('#aiGo'), out = used() >= 3 && window.KTS_MASTER !== true;
    b.style.display = D.ai || out ? 'none' : ''; b.textContent = '해설 보기 (오늘 ' + Math.max(0, 3 - used()) + '건 남음)';
    if (out && !D.ai) $('#ai').innerHTML = '<p class="note">오늘 무료 해설 3건을 다 썼습니다. 표와 A4는 그대로 쓰실 수 있습니다.</p>';
  }
  function aiPaint() {
    var a = D.ai; function ol(t, l) { return l.length ? '<h3>' + t + '</h3><ol>' + l.map(function (x) { return '<li>' + esc(x) + '</li>' }).join('') + '</ol>' : '' }
    if (a) $('#ai').innerHTML = (a.head ? '<h3>종합</h3><p>' + esc(a.head) + '</p>' : '') + (a.why ? '<h3>왜 막히는가</h3><p>' + esc(a.why) + '</p>' : '') + ol('현장에서 먼저 볼 것', a.look) + ol('다음 확인처', a.next) + '<p class="note">참고용 해설입니다.' + (a.cut ? ' 표에 없는 값이 든 문장 ' + a.cut + '개는 뺐습니다.' : '') + '</p>';
    aiBtn();
  }
  $('#aiGo').onclick = function () {
    if (!P || !G || D.busy) return;
    var d = D, g0 = JSON.stringify(G.main); d.busy = true; $('#aiGo').disabled = true; $('#ai').innerHTML = '<p class="note">해설을 쓰는 중입니다…</p>';
    KTS_RIGHTS_AI.ask(P, G).then(function (a) {
      if (d !== D || g0 !== JSON.stringify(G.main)) return; d.ai = a; try { localStorage.setItem('kts_rights_ai', JSON.stringify({ d: day(), n: used() + 1 })) } catch (e) { } aiPaint();
    }, function () { if (d === D) { $('#ai').innerHTML = '<p class="note">해설을 불러오지 못했습니다. 표는 그대로 쓰실 수 있습니다.</p>'; $('#aiGo').textContent = '다시 시도' } }).then(function () { d.busy = false; if (d === D) paint() });
  };
  $('#f').onsubmit = function (e) { e.preventDefault(); run($('#q').value) };
  document.querySelectorAll('.ex button').forEach(function (b) { b.onclick = function () { $('#q').value = b.dataset.q; run(b.dataset.q) } });
  /* 판정이 바뀌면 옛 해설은 맞지 않으므로 지운다 */
  function regate() { if (D.ai) { D.ai = null; $('#ai').innerHTML = '<p class="note">판정이 바뀌어 해설을 지웠습니다.</p>'; aiBtn() } paint() }
  $('#plan').oninput = regate; $('#noL').onchange = regate; $('#lease').oninput = function () { D.lease = this.value.trim(); paint() };
  function shrink(f, max, q) {
    return new Promise(function (res, rej) {
      var im = new Image(), u = URL.createObjectURL(f);
      im.onload = function () { var k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', q)) };
      im.onerror = rej; im.src = u;
    });
  }
  $('#pho').onchange = function () {
    var d = D; Promise.all([].slice.call(this.files, 0, 3).map(function (f) { return shrink(f, 700, .72) })).then(function (a) { if (d !== D) return; D.photos = a; thumbs(); paint() }, function () { msg('사진을 열지 못했습니다. JPG나 PNG로 다시 올려 주세요.') });
  };
  $('#deed').onchange = function () {
    var fs = [].slice.call(this.files), d = D; if (!fs.length) return;
    var pdf = fs.filter(function (f) { return /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name) })[0];
    function put(a) { if (d === D) { D.deed = a; paint() } }
    put([['등기부', '읽는 중…']]);
    var txt = pdf ? KTS_DEED.pdfText(pdf) : Promise.all(fs.slice(0, 6).map(function (f) { return shrink(f, 2000, .85) })).then(function (a) { return KTS_RIGHTS_AI.deedPhoto(a.map(function (s) { return { mimeType: 'image/jpeg', data: s.split(',')[1] } })) });
    txt.then(function (t) {
      var R = KTS_DEED.parse(t);
      put(R.ok ? KTS_DEED.lines(R).concat([['읽은 방법', (pdf ? 'PDF 글자' : '사진 판독') + ' · 원본 대조 필요']]) : [['등기부', pdf ? '글자를 읽지 못했습니다 — 스캔한 PDF면 사진으로 올려 주세요' : '등기부 글자를 찾지 못했습니다 — 더 또렷한 사진이 필요합니다']]);
    }, function () { put([['등기부', '읽지 못했습니다 — 다시 올려 주세요']]) });
  };
  $('#a4').onclick = function () { paint(); location.href = '/rights/print.html' };
  aiBtn();
  var u = new URLSearchParams(location.search), o = null;
  if (u.get('r')) try { o = JSON.parse(sessionStorage.getItem(KEY)) } catch (e) { }
  if (o && o.P) {
    P = o.P; D = { ai: o.ai, deed: o.deed, photos: o.photos || [], lease: o.lease || '' };
    $('#q').value = P.q; $('#plan').value = o.plan || ''; $('#noL').checked = !!o.noL; $('#lease').value = D.lease; $('#out').className = 'on'; thumbs(); links(); aiPaint(); paint();
  } else if (u.get('q')) { $('#q').value = u.get('q'); run(u.get('q')) }
  window.__RIGHTS = function () { return { P: P, G: G, D: D } };
})();
