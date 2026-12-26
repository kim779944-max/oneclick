/* 113 — 1초 진단 용어 풀이: 맹지 · 지구단위계획구역 · 건축신고/허가 · 배수·오수량
   화면 설명 전용(저장·서버 0). 지구단위 조회만 브이월드 1회(KTSK.vw). 인쇄·미리보기에는 섞이지 않는다. */
(function (g) {
  'use strict';
  var NAME = { meng: '맹지', jigu: '지구단위계획구역', build: '건축신고 · 건축허가', drain: '배수 · 오수량' };
  var CHIP = { meng: '맹지란? 벗어나는 방법', jigu: '지구단위계획구역이란?', build: '건축신고·허가 차이', drain: '물 나오는 양 계산' };
  var ROOM = { meng: ['meng', 'drain'], road: ['meng'], nbr: ['meng'], usezone: ['jigu', 'build'], useplan: ['jigu', 'build'], develop: ['build', 'drain', 'jigu', 'meng'], bldg: ['build', 'drain'], water: ['drain'], land: ['build'] };
  var WORD = { '지구단위계획구역': 'jigu', '건축신고': 'build', '건축허가': 'build', '맹지': 'meng' };
  var EUM = 'https://www.eum.go.kr/', CTX = null, LAY = null, BACK = null, RUN = 0, CUR = '';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function num(n, d) { return Number(n).toLocaleString('ko-KR', { maximumFractionDigits: d == null ? 0 : d }); }
  function ul(a) { return '<ul>' + a.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>'; }
  function way(t, need, doc, warn) { return '<details><summary>' + t + '</summary><dl><dt>조건</dt><dd>' + need + '</dd><dt>서류</dt><dd>' + doc + '</dd>' + (warn ? '<dt>주의</dt><dd>' + warn + '</dd>' : '') + '</dl></details>'; }
  function here(h, id) { return '<div class="th-here"' + (id ? ' id="' + id + '" aria-live="polite"' : '') + '><b>이 땅은</b>' + h + '</div>'; }
  function room(k) { var r = CTX && CTX.rooms && CTX.rooms.filter(function (x) { return x.key === k; })[0]; return r && r.s && r.s !== 'none' ? String(r.value || '') : ''; }
  function uses() { return ((CTX && CTX.c.use) || []).filter(function (x) { return !/접함/.test(x.cn || ''); }).map(function (x) { return String(x.nm || '').replace(/\s/g, ''); }); }

  function meng() {
    var v = room('meng');
    return here(v ? ' 자동 판정 <strong>' + esc(v) + '</strong> · 지적도로 본 1차 추정이라 현장과 관청 확인이 필요합니다.' : ' 아직 판정값이 없습니다. 지적도와 현장에서 도로를 확인하세요.')
      + '<h4>뜻</h4><p>도로에 닿는 부분이 없는 땅입니다. 건물을 지을 대지는 원칙적으로 <strong>도로에 2m 이상</strong> 닿아야 해서, 맹지는 그대로는 건축이 어렵습니다.</p>'
      + '<h4>필요한 도로 조건</h4>' + ul(['도로 너비는 원칙적으로 4m 이상, 사람과 차가 다닐 수 있어야 합니다.', '연면적 2,000㎡(공장 3,000㎡) 이상 건물은 너비 6m 이상 도로에 4m 이상 닿아야 합니다.', '도시지역·지구단위계획구역이 아닌 일부 면·읍 지역은 이 기준이 적용되지 않을 수 있습니다. 시군구 건축과에 물어보세요.'])
      + '<h4>벗어나는 방법</h4>'
      + way('1. 도로까지 이어지는 땅을 사거나 교환', '옆 땅 주인과 합의. 필요한 폭만큼 분할할 수 있는지 먼저 확인', '매매(교환)계약서, 등기부, 토지대장, 지적도, 분할측량 성과도', '분할 최소면적 제한에 걸릴 수 있습니다. 분할 가능을 계약 조건으로 넣으세요.')
      + way('2. 토지사용승낙서 받기', '길로 쓸 땅 주인(공유면 공유자 확인)의 승낙', '토지사용승낙서, 인감증명서, 등기부, 사용할 부분을 표시한 도면', '땅 주인이 바뀌면 새 주인에게 주장하기 어려울 수 있습니다. 지역권 등기를 함께 검토하세요.')
      + way('3. 도로 지정받기 (건축법 제45조)', '허가권자가 위치를 지정·공고. 원칙은 이해관계인 동의, 주민이 오래 통행로로 쓴 사실상의 길은 건축위원회 심의로 동의 없이 지정될 수 있음', '도로 지정 동의서, 위치도·현황도, 이용 현황 사진', '오래 쓴 길이라도 자동으로 건축법 도로가 되지는 않습니다.')
      + way('4. 구거·국유지 사용허가', '사이에 도랑(구거)이나 국공유지가 있을 때. 관리청이 물 흐름과 원래 목적에 지장이 없다고 판단해야 함', '사용허가(점용) 신청서, 위치도, 공사 계획도면. 농업용 시설은 시군구나 한국농어촌공사에 신청', '기간이 있고 사용료를 냅니다. 사유지 도랑이면 주인 승낙이 필요합니다.')
      + way('5. 통행지역권 등기', '길로 쓸 땅 주인과 설정 계약', '지역권설정계약서, 등기권리증, 인감증명서, 지역권 도면', '등기를 해야 땅 주인이 바뀌어도 주장할 수 있습니다.')
      + way('6. 주위토지통행권 (민법 제219조·제220조)', '다른 길이 없거나 비용이 지나치게 클 때. 합의가 안 되면 소송', '지적도, 현황 사진, 측량 감정 자료', '꼭 필요한 폭만 인정됩니다. 이겨도 <strong>건축허가에 필요한 폭까지 보장되지는 않습니다.</strong> 원칙은 보상 의무가 있고, 땅을 나누거나 일부만 팔아서 생긴 맹지는 나눈 당사자 사이에서만 보상 없이 지나갈 수 있습니다.')
      + '<h4>계약 전 확인</h4>' + ul(['지적도에 길이 있는지, 현장에 실제 길이 있는지 둘 다 봅니다.', '길로 쓰는 땅의 등기부에서 주인을 확인합니다.', '시군구 건축과에 “이 지번에 건축허가용 도로로 인정되는지” 물어봅니다.'])
      + '<p class="th-src">근거: 건축법 제2조·제3조·제44조·제45조, 시행령 제28조, 민법 제219조·제220조, 농어촌정비법 제23조</p>';
  }

  function jigu() {
    return here(' 조회하고 있습니다…', 'thJigu')
      + '<h4>뜻</h4><p>한 구역을 계획적으로 정비하려고 건물 용도, 건폐율, 용적률, 높이, 건축선, 도로를 <strong>따로 정해 둔 곳</strong>입니다. 구역 안에서는 그 계획에 맞게 지어야 합니다.</p>'
      + '<h4>무엇이 달라지나</h4>' + ul(['같은 용도지역이라도 지을 수 있는 용도와 용적률이 다를 수 있습니다.', '용적률·용도가 완화되기도 하고, 특정 업종이나 단독 개발이 막히기도 합니다.', '옆 필지와 함께 개발하도록 정한 곳(공동개발)도 있습니다.', '건축신고 특례(200㎡ 미만·3층 미만)는 이 구역에서 쓸 수 없습니다.'])
      + '<h4>꼭 볼 서류</h4>' + ul(['토지이용계획확인원', '지구단위계획 결정도와 결정조서', '<strong>시행지침(민간부문)</strong>: 내 필지의 허용·불허 용도, 용적률, 높이가 적혀 있습니다.'])
      + '<p>시행지침은 시군구 도시계획과나 토지이음의 고시정보에서 확인합니다.</p>'
      + '<p class="th-src">근거: 국토계획법 제49조~제54조, 건축법 제14조 · 구역 자료: 브이월드</p>';
  }
  function jiguLoad() {
    var my = ++RUN, K = g.KTSK, S = (K && K.state) || {}, el = function () { return my === RUN && document.getElementById('thJigu'); };
    function say(h) { var e = el(); if (e) e.innerHTML = '<b>이 땅은</b>' + h; }
    var link = ' <a href="' + EUM + '" target="_blank" rel="noopener">토지이음에서 확인</a>';
    var inUse = uses().some(function (n) { return /지구단위계획구역/.test(n); });
    if (!CTX || CTX.c.mode === 'multi' || !(+S.lat > 30 && +S.lon > 120) || !K.vw) return say(' 필지 하나를 진단했을 때 구역 이름을 조회합니다.' + link);
    K.vw('req/data', { service: 'data', request: 'GetFeature', version: '2.0', data: 'LT_C_UPISUQ161', geometry: 'false', attribute: 'true', crs: 'EPSG:4326', size: 10, geomFilter: 'POINT(' + S.lon + ' ' + S.lat + ')' }).then(function (r) {
      r = (r && r.response) || {};
      if (r.status !== 'OK' && r.status !== 'NOT_FOUND') throw new Error('data');
      var F = r.status === 'OK' ? r.result.featureCollection.features || [] : [];
      if (!F.length) return say(inUse ? ' 토지이용계획에는 <strong>지구단위계획구역</strong>으로 나오지만 구역 이름은 조회되지 않았습니다.' + link : ' 지도 자료에서 <strong>지구단위계획구역으로 조회되지 않았습니다.</strong> 최종 확인은 토지이용계획확인원으로 하세요.' + link);
      say(' <strong>지구단위계획구역 안</strong>으로 조회됩니다.' + F.map(function (f) {
        var p = f.properties || {}, n = String(p.dgm_nm || '').trim().replace(/지구단위계획구?$/, '지구단위계획구역') || '이름 미확인', a = +p.dgm_ar, y = (/NTC(\d{4})(\d\d)/.exec(p.ntfc_sn || '') || []);
        return '<table class="th-t"><tr><th>구역 이름</th><td>' + esc(n) + '</td></tr>' + (a > 0 ? '<tr><th>구역 넓이</th><td>' + num(a) + '㎡ (' + num(a / 3.305785) + '평)</td></tr>' : '') + (y[1] ? '<tr><th>고시 자료</th><td>' + y[1] + '년 ' + (+y[2]) + '월 등록번호 기준</td></tr>' : '') + '</table><p><a href="https://search.naver.com/search.naver?query=' + encodeURIComponent(n + ' 시행지침 결정조서') + '" target="_blank" rel="noopener">이 구역 시행지침 검색</a> ·' + link + '</p>';
      }).join('') + '<p>허용 용도와 용적률은 이 자료에 없습니다. 시행지침에서 확인하세요.</p>');
    }).catch(function () { say(' 구역 이름을 불러오지 못했습니다.' + (inUse ? ' 토지이용계획에는 지구단위계획구역으로 나옵니다.' : '') + link + ' <button type="button" data-th="again">다시 조회</button>'); });
  }

  function build() {
    var z = room('usezone'), U = uses(), h, rural = /관리지역|농림지역|자연환경보전지역/.test(z), city = /주거지역|상업지역|공업지역|녹지지역|도시지역/.test(z), no = U.some(function (n) { return /지구단위계획구역|방재지구|붕괴위험지역/.test(n); });
    if (!z || !(rural || city)) h = ' 용도지역을 확인하지 못해 신고 범위를 가를 수 없습니다.';
    else if (rural && city) h = ' 용도지역이 둘 이상 걸쳐 있습니다(' + esc(z) + '). 관청에 신고 범위를 확인하세요.';
    else if (rural && !no) h = ' <strong>' + esc(z) + '</strong> · 연면적 200㎡ 미만이고 3층 미만이면 <strong>건축신고</strong> 범위로 봅니다.';
    else h = ' <strong>' + esc(z) + '</strong>' + (rural ? ' · 신고 특례 제외 구역이 있어' : ' ·') + ' 새로 지을 때 연면적 합계 100㎡ 이하면 <strong>건축신고</strong>, 넘으면 <strong>건축허가</strong>로 봅니다.';
    return here(h)
      + '<h4>한눈에 비교</h4><table class="th-t th-c"><tr><th></th><th>건축신고</th><th>건축허가</th></tr>'
      + '<tr><th>뜻</th><td>작은 건축은 신고하면 허가받은 것으로 봄</td><td>관청이 심사해 허가해야 지을 수 있음</td></tr>'
      + '<tr><th>대상</th><td>아래 신고 범위 안</td><td>신고 범위를 넘는 건축</td></tr>'
      + '<tr><th>처리</th><td>5일 안에 통지, 협의가 있으면 20일 안</td><td>규모와 협의에 따라 다름</td></tr>'
      + '<tr><th>착공 기한</th><td>1년 (사유 있으면 1년 안에서 연장)</td><td>2년 (사유 있으면 1년 안에서 연장)</td></tr></table>'
      + '<h4>신고로 되는 범위</h4>' + ul(['연면적 합계 100㎡ 이하 건축', '관리·농림·자연환경보전지역에서 연면적 200㎡ 미만이고 3층 미만 (지구단위계획구역·방재지구·붕괴위험지역 제외)', '바닥면적 합계 85㎡ 이내 증축·개축·재축 (3층 이상은 연면적의 10분의 1 이내)', '높이 3m 이하 증축', '연면적 200㎡ 미만이고 3층 미만 건물의 대수선'])
      + '<h4>서류</h4><p><strong>신고</strong></p>' + ul(['건축·대수선·용도변경 신고서', '배치도, 평면도, 입면도, 단면도 (100㎡ 넘는 단독주택은 건축계획서·구조도 추가)', '땅 소유나 사용 권리를 증명하는 서류'])
      + '<p><strong>허가</strong></p>' + ul(['건축허가 신청서', '건축계획서, 배치도, 평면도, 구조 관련 도면 등 설계도서', '땅 소유나 사용 권리를 증명하는 서류'])
      + '<p>농지전용, 산지전용, 개발행위, 배수·오수 서류는 해당할 때 둘 다 함께 냅니다.</p>'
      + '<p class="th-warn">신고라고 해서 무조건 되는 것은 아닙니다. 도로, 배수, 농지·산지 전용이 걸리면 관청이 심사해 거부할 수 있습니다.</p>'
      + '<p class="th-src">근거: 건축법 제11조·제14조, 시행규칙 제6조·제12조 · 신청은 <a href="https://www.eais.go.kr/" target="_blank" rel="noopener">세움터</a></p>';
  }

  /* 건축물의 용도별 오수발생량 산정기준 (환경부고시 제2025-165호, 2025.10.1 시행) */
  var Q = [['house', '단독주택', 0], ['farm', '농업인주택', 0], ['apt', '아파트·연립·다세대(1호)', 0], ['a', '일반음식점', 60], ['a', '휴게음식점(카페)', 35], ['a', '상점·소매점', 15], ['a', '사무소', 15], ['a', '오피스텔', 10], ['a', '의원(입원실 없음)', 15], ['a', '의원(입원실 있음)', 18], ['a', '숙박시설', 20], ['a', '관광펜션', 35], ['a', '찜질방', 16], ['a', '목욕장·사우나', 46], ['a', '노인복지시설', 9], ['a', '종교집회장', 12], ['a', '식품제조·가공', 15], ['a', '공장·수리점', 5]];
  function drain() {
    var A = CTX && +CTX.c.area || 0;
    return '<p>물은 두 가지로 나눠 계산합니다. <strong>오수</strong>(건물에서 쓰고 버리는 물)와 <strong>빗물</strong>입니다.</p>'
      + '<h4>1. 하루 오수량</h4><div class="th-f"><label>건물 용도<select id="thUse">' + Q.map(function (q, i) { return '<option value="' + i + '">' + q[1] + (q[2] ? ' (' + q[2] + 'L/㎡)' : '') + '</option>'; }).join('') + '</select></label>'
      + '<label id="thRL">방 수 (거실 포함)<input id="thR" type="number" inputmode="numeric" min="1" max="50" value="4"></label><label id="thAL">연면적 (㎡)<input id="thA" type="number" inputmode="decimal" min="1" value="100"></label>'
      + '<label id="thEL" class="th-ck"><input id="thE" type="checkbox"' + (/[가-힣]+[읍면](?=\s|$)/.test(CTX && CTX.c.addr || '') ? ' checked' : '') + '>읍·면 지역</label></div><div class="th-r" id="thQ" aria-live="polite"></div>'
      + '<h4>오수량으로 갈리는 것</h4>' + ul(['<strong>하수처리구역 안</strong>: 공공하수도에 연결합니다. 하수처리장 여유 용량이 없으면 허가가 늦어지거나 조건이 붙을 수 있습니다.', '<strong>하수처리구역 밖</strong>: 하루 2㎥ 이하는 정화조, 2㎥를 넘으면 오수처리시설을 놓아야 합니다.', '공공하수도로 내보내는 오수가 하루 10㎥ 이상 늘면 원인자부담금 대상입니다.', '팔당·대청호 특별대책지역과 수변구역은 규모와 업종 제한이 따로 있습니다.'])
      + '<h4>2. 빗물 (배수로로 나가는 양)</h4><div class="th-f"><label>개발 면적 (㎡)<input id="thB" type="number" inputmode="decimal" min="1" value="' + (A ? Math.round(A) : 1000) + '"></label><label>1시간 비의 양 (mm)<input id="thI" type="number" inputmode="decimal" min="1" max="300" value="80"></label>'
      + '<label>지금 땅<select id="thC0"><option value="0.3">숲·밭 (0.3)</option><option value="0.5">흙마당 (0.5)</option><option value="0.8">포장·건물 (0.8)</option></select></label><label>개발 뒤<select id="thC1"><option value="0.8">포장·건물 위주 (0.8)</option><option value="0.6">마당 섞임 (0.6)</option></select></label></div><div class="th-r" id="thW" aria-live="polite"></div>'
      + '<p>유출계수와 비의 양은 어림값입니다. 실제 설계는 토목 설계사무소가 지역 강우 자료와 배수로 단면으로 계산합니다.</p>'
      + '<h4>허가가 막히는 경우</h4>' + ul(['물을 내보낼 하수도, 하천, 구거가 이어지지 않을 때', '남의 땅을 지나야 하는데 승낙이 없을 때', '기존 배수로가 좁아 늘어난 물이 넘칠 우려가 있을 때', '하수도가 없는 곳은 건축을 원칙적으로 허가하지 않습니다. 개인하수처리시설 등으로 처리하는 예외는 조례와 관청 판단에 따릅니다.'])
      + '<h4>해결 방법</h4>' + ul(['배수로를 넓히거나 새로 내기', '빗물 저류조·침투시설로 나가는 양 줄이기', '구거 사용허가, 농업용 배수로는 관리자(시군구·한국농어촌공사) 협의', '남의 땅은 배수관 매설 승낙서 받기'])
      + '<h4>서류</h4>' + ul(['배수계획도와 우수·오수 계획 평면도', '오수발생량 산정서, 정화조나 오수처리시설 설치신고서', '구거 사용허가서 또는 토지사용승낙서', '면적이 크면 재해영향평가 협의 자료 (원칙 5,000㎡, 개발행위허가는 용도지역별 기준)'])
      + '<p class="th-src">근거: 환경부고시 제2025-165호, 하수도법 시행령 제24조·제35조, 국토계획법 제58조, 개발행위허가운영지침, 자연재해대책법 시행령 별표 1</p>';
  }
  function $(i) { return document.getElementById(i); }
  function val(i) { var v = parseFloat($(i).value); return v > 0 && isFinite(v) ? v : 0; }
  function calc() {
    if (!$('thUse')) return;
    var q = Q[+$('thUse').value], home = q[0] !== 'a', L, how;
    $('thRL').hidden = !home; $('thAL').hidden = home; $('thEL').hidden = q[0] === 'a' || q[0] === 'farm';
    if (home) {
      var R = Math.floor(val('thR')), n = !R ? 0 : q[0] === 'apt' ? (R === 1 ? 2 : 2.7 + (R - 2) * .5) : Math.max(2, 2 + (R - 2) * .5), u = q[0] === 'farm' || $('thE').checked ? 170 : 200;
      L = n * u; how = num(n, 1) + '명 × ' + u + 'L';
    } else { L = val('thA') * q[2]; how = num(val('thA'), 1) + '㎡ × ' + q[2] + 'L'; }
    var m = L / 1000;
    $('thQ').innerHTML = !L ? '숫자를 넣어 주세요.' : '<b>하루 ' + num(m, 2) + '㎥</b> <span>' + how + ' = ' + num(L) + 'L</span><p>하수처리구역 밖이면 <strong>' + (m > 2 ? '오수처리시설' : '정화조') + '</strong>' + (m > 2 ? ' (2㎥ 초과)' : ' (2㎥ 이하)') + (m >= 10 ? '<br>공공하수도에 연결하면 <strong>원인자부담금 대상</strong> (10㎥ 이상)' : '') + '</p>';
    var B = val('thB'), I = val('thI'), f = B * I / 1000, a = f * +$('thC0').value, b = f * +$('thC1').value;
    $('thW').innerHTML = !f ? '숫자를 넣어 주세요.' : '<b>1시간에 ' + num(a, 1) + '㎥ → ' + num(b, 1) + '㎥</b> <span>초당 ' + num(b / 3.6, 1) + 'L</span><p>' + (b > a ? '개발 뒤 <strong>' + num(b - a, 1) + '㎥</strong> 늘어납니다. 배수로가 이만큼 더 받을 수 있는지가 핵심입니다.' : '개발 전보다 늘지 않습니다.') + '</p>';
  }

  var BODY = { meng: meng, jigu: jigu, build: build, drain: drain };
  function css() {
    if ($('thCss')) return; var s = document.createElement('style'); s.id = 'thCss';
    s.textContent = '.th-chips{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}.th-chips button{min-height:44px;padding:0 14px;border:1px solid #ff6b00;border-radius:22px;background:transparent;color:#ffa347;font:700 14px/1.2 inherit;font-family:inherit;cursor:pointer}.th-w{cursor:pointer;text-decoration:underline;text-decoration-color:#ff6b00;text-decoration-thickness:2px;text-underline-offset:3px}'
      + '#thLay{position:fixed;inset:0;z-index:70;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px}#thLay[hidden]{display:none}#thBox{box-sizing:border-box;width:min(620px,100%);max-height:90vh;overflow:auto;overscroll-behavior:contain;background:#0f1c30;color:#e9effb;border:1px solid #22324e;border-radius:18px;padding:0 18px 20px;font-size:16px;line-height:1.65;word-break:keep-all;overflow-wrap:anywhere;text-align:start}#thBox *{box-sizing:border-box}'
      + '#thBox .th-h{position:sticky;top:0;background:#0f1c30;display:flex;align-items:center;gap:10px;padding:14px 0 10px;border-bottom:1px solid #22324e;z-index:1}#thBox h3{flex:1;margin:0;font-size:20px;line-height:1.3;color:#e9effb}#thBox h4{margin:20px 0 6px;font-size:17px;color:#ffa347}#thBox p{margin:6px 0}#thBox ul{margin:6px 0;padding-inline-start:20px}#thBox li{margin:4px 0}#thBox a{color:#ffa347}'
      + '#thBox button{min-height:44px;padding:0 14px;border-radius:12px;border:1px solid #22324e;background:#0b1526;color:#e9effb;font-family:inherit;font-size:15px;font-weight:700;cursor:pointer}#thBox .th-h button{flex:none}#thBox .th-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0}#thBox .th-tabs [aria-current]{background:#ff6b00;border-color:#ff6b00;color:#0b1526}#thBox :focus-visible{outline:3px solid #ffa347;outline-offset:2px}'
      + '.th-here,.th-r{background:#0b1526;border-inline-start:4px solid #ff6b00;border-radius:12px;padding:12px 14px;margin:12px 0}.th-here>b{color:#ffa347}.th-r b{font-size:20px;color:#ffa347}.th-r span{color:#b9c7db;font-size:14px}.th-t{width:100%;border-collapse:collapse;margin:8px 0;font-size:15px}.th-t th,.th-t td{border:1px solid #22324e;padding:8px;text-align:start;vertical-align:top;color:#e9effb;background:transparent}.th-t th{color:#b9c7db;font-weight:700}.th-c th:first-child{width:20%}'
      + '#thBox details{border:1px solid #22324e;border-radius:12px;margin:6px 0;background:#0b1526}#thBox summary{min-height:48px;padding:12px 14px;font-weight:700;cursor:pointer}#thBox dl{margin:0;padding:0 14px 12px}#thBox dt{color:#ffa347;font-size:14px;font-weight:700;margin-top:6px}#thBox dd{margin:0}.th-warn{border:1px solid #e0b25a;border-radius:12px;padding:10px 14px}.th-src{color:#b9c7db;font-size:14px;margin-top:16px!important}'
      + '.th-f{display:grid;grid-template-columns:1fr 1fr;gap:10px}.th-f label{display:flex;flex-direction:column;gap:4px;font-size:14px;color:#b9c7db;min-width:0}.th-f label[hidden]{display:none}.th-f .th-ck{flex-direction:row;align-items:center;gap:8px;min-height:44px}.th-f input:not([type=checkbox]),.th-f select{width:100%;min-width:0;height:46px;padding:0 10px;border-radius:10px;border:1px solid #22324e;background:#0b1526;color:#e9effb;font:16px inherit;font-family:inherit}.th-ck input{width:22px;height:22px;accent-color:#ff6b00}'
      + '@media(max-width:600px){#thLay{align-items:flex-end;padding:0}#thBox{border-radius:18px 18px 0 0;max-height:94vh;padding:0 16px calc(20px + env(safe-area-inset-bottom))}.th-f{grid-template-columns:1fr}}@media print{#thLay,.th-chips{display:none!important}.th-w{text-decoration:none}}';
    document.head.appendChild(s);
  }
  function make() {
    if (LAY) return; css();
    LAY = document.createElement('div'); LAY.id = 'thLay'; LAY.hidden = true; LAY.innerHTML = '<div id="thBox" role="dialog" aria-modal="true" aria-labelledby="thT"></div>'; document.body.appendChild(LAY);
    LAY.addEventListener('click', function (e) {
      if (e.target === LAY) return shut(); var b = e.target.closest('[data-th]'); if (!b) return; var a = b.getAttribute('data-th');
      if (a === 'x') shut(); else if (a === 'again') { $('thJigu').innerHTML = '<b>이 땅은</b> 조회하고 있습니다…'; jiguLoad(); } else paint(a);
    });
    LAY.addEventListener('input', calc); LAY.addEventListener('change', calc);
  }
  function paint(k) {
    RUN++; CUR = k; var B = $('thBox');
    B.innerHTML = '<div class="th-h"><button type="button" data-th="x">← 뒤로</button><h3 id="thT">' + NAME[k] + '</h3></div><div class="th-tabs">' + Object.keys(NAME).map(function (n) { return '<button type="button" data-th="' + n + '"' + (n === k ? ' aria-current="true"' : '') + '>' + NAME[n].replace(' · 건축허가', '·허가') + '</button>'; }).join('') + '</div>' + BODY[k]()
      + '<p class="th-src">일반적인 설명과 1차 참고용입니다. 조례와 현장에 따라 달라지니 계약 전에 시군구 담당 부서와 건축사에게 확인하세요.</p>';
    B.scrollTop = 0; B.querySelector('[data-th]').focus({ preventScroll: true }); if (k === 'drain') calc(); if (k === 'jigu') jiguLoad();
  }
  function open(k, from) { if (!BODY[k]) return; make(); BACK = from ? from.getAttribute('data-term') : ''; LAY.hidden = false; paint(k); }
  function shut() { if (!LAY || LAY.hidden) return; RUN++; LAY.hidden = true; var s = document.getElementById('kSheet'), f = s && (s.querySelector('.th-chips [data-term="' + BACK + '"]') || s.querySelector('.x')); if (f) f.focus({ preventScroll: true }); }

  document.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('[data-term]'); if (t) { e.preventDefault(); open(t.getAttribute('data-term'), t); } });
  window.addEventListener('keydown', function (e) {   /* 풀이 창이 위에 있으면 아래 시트의 단축키를 막는다 */
    if (!LAY || LAY.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); return shut(); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') return e.stopPropagation();
    if (e.key !== 'Tab') return; e.stopPropagation();
    var f = [].filter.call(LAY.querySelectorAll('button,a[href],input,select,summary'), function (x) { return x.offsetParent; }), a = f[0], z = f[f.length - 1], d = document.activeElement;
    if (e.shiftKey && d === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && d === z) { e.preventDefault(); a.focus(); }
  }, true);

  g.KTS_TERM = {
    open: open,
    chips: function (key) { css(); return ROOM[key] ? '<div class="th-chips" role="group" aria-label="용어 풀이">' + ROOM[key].map(function (k) { return '<button type="button" data-term="' + k + '">' + CHIP[k] + '</button>'; }).join('') + '</div>' : ''; },
    mark: function (s, res) {   /* 시트 안 낱말도 누를 수 있게 — 화면 DOM만, 인쇄용 문서는 따로 그려져 영향 없음 */
      CTX = res; var w = document.createTreeWalker(s, NodeFilter.SHOW_TEXT, null), L = [], n;
      while ((n = w.nextNode())) if (!n.parentNode.closest('button,select,a,label')) L.push(n);
      L.forEach(function (t) {
        for (var m; (m = /지구단위계획구역|건축신고|건축허가|맹지/.exec(t.data));) {
          var b = t.splitText(m.index), rest = b.splitText(m[0].length), e = document.createElement('span');
          e.className = 'th-w'; e.setAttribute('data-term', WORD[m[0]]); b.parentNode.replaceChild(e, b); e.appendChild(b); t = rest;
        }
      });
    }
  };
})(window);
