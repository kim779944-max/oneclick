/* 권리분석 A4 한 장 — 화면(index)이 넘긴 값으로 그린다. 지도·버튼은 넣지 않는다 (020) */
(function (g) {
  'use strict';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] }) }
  function n(v, d) { return v == null || v === '' || !isFinite(v) ? '미확인' : Number(v).toLocaleString('ko-KR', { maximumFractionDigits: d || 0 }) }
  function py(m) { return m ? ' (' + n(m / 3.305785, 0) + '평)' : '' }
  function bdg(v) { return '<b class="bd ' + (v === '통과' ? 'ok' : v === '미통과' ? 'no' : 'ask') + '">' + v + '</b>' }
  function eok(w) { if (!w) return '미확인'; var m = Math.round(w / 1e4), e = Math.floor(m / 1e4); m %= 1e4; return ((e ? n(e) + '억 ' : '') + (m ? n(m) + '만' : '')).trim() + '원' }
  function bldTxt(b) {
    if (!b) return '미확인';
    if (b.st === 'OK') { var i = b.items[0] || {}; return [i.mainPurpsCdNm, i.totArea ? '연면적 ' + n(+i.totArea, 2) + '㎡' : '', i.grndFlrCnt ? '지상 ' + i.grndFlrCnt + '층' : '', b.items.length > 1 ? '외 ' + (b.items.length - 1) + '동' : ''].filter(Boolean).join(' · ') }
    return b.st === 'EMPTY' ? '건축물대장 없음' : '미확인(조회 응답 없음)';
  }
  function gap(P) {
    if (!P.area || !P.areaMap) return '미확인';
    var d = P.areaMap - P.area, t = n(Math.abs(d), 1) + '㎡';
    return Math.abs(d) <= Math.max(1, P.area * .02) ? '일치 (차이 ' + t + ')' : '차이 ' + (d > 0 ? '+' : '−') + t + ' — 경계측량 확인';
  }
  function prof(S) {
    function one(p, t) {
      if (!p) return '';
      var lo = Math.min.apply(0, p.h), hi = Math.max.apply(0, p.h), k = hi - lo || 1;
      var pts = p.h.map(function (h, i) { return i * 5 + ',' + (31 - (h - lo) / k * 27).toFixed(1) }).join(' ');
      return '<span class="pf"><svg viewBox="0 0 200 34" preserveAspectRatio="none" aria-hidden="true"><polygon fill="#ffe3cc" points="0,34 ' + pts + ' 200,34"/><polyline fill="none" stroke="#ff6b00" stroke-width="1.6" points="' + pts + '"/></svg><em>단면 ' + t + ' ' + n(p.len) + 'm · 표고 ' + n(lo) + '~' + n(hi) + 'm</em></span>';
    }
    return one(S.ew, '서→동') + one(S.ns, '북→남');
  }
  function look(G) {
    var o = [], T = { road: '진입로 — 실제 차가 들어가는 길이 있는지, 그 길 땅 주인이 누구인지', slope: '경사 — 가장 가파른 곳의 높이차와 흘러내린 흔적', use: '구역 표지 — 보호구역·허가구역 안내판과 주변 건축 사례', scale: '쓸 자리 — 실제로 개발할 범위를 현장에서 좁혀 보기' };
    G.main.forEach(function (x) { if (x.v === '미통과') o.unshift(T[x.id]); else if (x.v !== '통과') o.push(T[x.id]) });
    return o.concat(['경계 — 경계말뚝과 이웃 담장·묘지·농작물이 넘어와 있는지', '물길 — 비가 오면 물이 모이는 골과 배수로', '전기·상수도 — 가장 가까운 전봇대와 관로 위치']).slice(0, 3);
  }
  function next(G) { return (G.san ? ['시·군청 산지 담당 부서 — 산지 구분과 산지전용 기준'] : []).concat(['시·군청 개발행위 담당 부서 — 이 지번의 개발행위허가 기준', '시·군청 건축 담당 부서 — 건축법상 도로로 인정되는지', '토지이음·등기소 — 토지이용계획확인서와 등기부 원본']).slice(0, 3) }

  var CG = '<colgroup><col style="width:88px"><col><col style="width:88px"><col></colgroup>';
  function html(D) {
    var P = D.P, G = D.G, S = P.slope, A = D.ai, dl = D.deed, d = new Date(D.at || Date.now()), day = d.getFullYear() + '. ' + (d.getMonth() + 1) + '. ' + d.getDate() + '.';
    function kv(k, v, k2, v2) { return '<tr><th>' + k + '</th><td' + (k2 ? '' : ' colspan="3"') + '>' + esc(v) + '</td>' + (k2 ? '<th>' + k2 + '</th><td>' + esc(v2) + '</td>' : '') + '</tr>' }
    function li(a) { return a.map(function (x) { return '<li>' + esc(x) + '</li>' }).join('') }
    function gr(x, c) { return '<tr' + (c ? ' class="x"' : '') + '><th>' + x.name + '</th><td>' + bdg(x.v) + '</td><td>' + esc(x.why) + (x.flag ? ' · ' + esc(x.flag) : '') + (x.alt ? '<br>' + esc(x.alt) : '') + '<em>' + esc(x.src) + '</em></td></tr>' }
    var lk = A && A.look && A.look.length ? A.look : look(G), nx = A && A.next && A.next.length ? A.next : next(G);
    return '<header><div><h1>토지의 권리분석</h1><p>' + esc(P.short) + ' — 인허가·규제 및 확보 전략</p></div><div class="r">기준일 ' + day + '<br>출처: 브이월드·건축HUB 공부, 공개 수치표고</div></header>' +
      '<div class="band"><b>4개 중 ' + G.cnt.ok + '개 통과</b><span>' + esc(A && A.head || G.head) + '</span></div>' +
      '<table class="g"><thead><tr><th>관문</th><th>판정</th><th>근거와 수치</th></tr></thead><tbody>' + G.main.map(function (x) { return gr(x) }).join('') + G.extra.map(function (x) { return gr(x, 1) }).join('') + '</tbody></table>' +
      '<h2>공부 요약</h2><table>' + CG + '<tbody>' + kv('소재지', P.addr, '필지번호', P.pnu) + kv('지목', P.jimok || '미확인', '면적', n(P.area, 1) + '㎡' + py(P.area)) + kv('지적 면적', n(P.areaMap, 1) + '㎡', '공부 대조', gap(P)) +
      kv('공시지가', P.jiga ? n(P.jiga) + '원/㎡ (' + (P.jigaYear || '연도 미확인') + '년 기준)' : '미확인', '공시 총액', P.jiga && P.area ? eok(P.jiga * P.area) : '미확인') + kv('용도지역', P.zoneMain || '미확인', '소유 구분', (P.owner || '미확인') + (+P.sharers > 0 ? ' · 공유 ' + P.sharers + '인' : '')) + '</tbody></table>' +
      '<h2>경사 실측</h2>' + (S ? '<table>' + CG + '<tbody>' + kv('평균', S.mean.toFixed(1) + '° (' + S.pct + '%)', '중심 · 최고', S.center.toFixed(1) + '° · ' + S.max.toFixed(1) + '°') + kv('15° 이상', S.over15 + '%', '25° 이상', S.over25 + '%') + kv('표고', S.lo + '~' + S.hi + 'm', '향', S.dir + ' ' + S.asp + '°') + '</tbody></table><div class="pfs">' + prof(S) + '</div>' : '<p>경사 계산을 못 했습니다 — 미확인</p>') +
      '<h2>권리 요약</h2><table>' + CG + '<tbody>' + kv('소유·등기', dl ? dl.map(function (x) { return x[0] + ': ' + x[1] }).join(' / ') : '등기부 미첨부 — 미확인') + kv('이용 제한', G.limits.length ? G.limits.join(' · ') + ' (' + G.limits.length + '건)' : P.zones ? '제한 문구 없음' : '미확인') + kv('건축물대장', bldTxt(P.bld), '임대차', D.lease || '입력 없음') + '</tbody></table><p class="risk"><b>거래 위험</b> ' + esc(G.risk) + '</p>' +
      '<div class="two"><div><h2>현장에서 먼저 볼 것</h2><ol>' + li(lk) + '</ol></div><div><h2>다음 확인처</h2><ol>' + li(nx) + '</ol></div></div>' +
      (D.photos && D.photos.length ? '<div class="ph">' + D.photos.map(function (s) { return '<img src="' + s + '" alt="현장 사진">' }).join('') + '</div>' : '') +
      '<footer>참고용 · 법적 판단은 공부(公簿)와 담당 관청 확인이 기준입니다.' + (A ? ' 한 줄 판정·현장 확인·확인처 문구는 AI가 정리했습니다.' : '') + '</footer>';
  }
  g.KTS_RSHEET = { html: html, esc: esc, n: n, py: py, eok: eok, bldTxt: bldTxt, gap: gap, prof: prof, bdg: bdg };
})(window);
