/* =============================================================================
   455 — 더양식 고소장 변호사식 4대 기능 (2026-12-08)
   ① 증제N호증 증거목록(종류·자료·입증취지) + 주장↔증거 연결 칩 · 증거 없음 표시
   ② 범죄성립요건 자동점검표(확인 / 확인필요 / 추가자료 필요) + 저장 전 10항목 자동검수
   ③ 관련사건 3줄 + 문장 스타일 4택
   ④ 6대 범죄 모듈(사기·횡령·배임·명예훼손·모욕·폭행·상해)
   점검표·검수표는 화면 도구(편집 칸)에만 나오고, 제출 문서에는 들어가지 않는다.
   판례는 확인된 것만 — 사건번호를 지어내지 않고 [판례 확인 필요]로 남긴다(424).
   ========================================================================== */
(function () {
  'use strict';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function D() { return getCurrentDoc(); }
  function isComplaint() { return typeof appState !== 'undefined' && appState && appState.currentType === 'complaint'; }

  /* ---------- ④ 6대 범죄 모듈 ---------- */
  var CRIMES = {
    fraud: { nm: '사기', law: '형법 제347조 제1항', phrase: '피고소인은 처음부터 변제·이행할 의사나 능력이 없었음에도 고소인을 기망하여 재물을 교부받아 편취하였습니다.',
      req: [['기망행위', /거짓|속이|속여|기망|허위|가장|하겠다|약속|확정적/], ['착오', /믿고|믿었|신뢰|착오|오인|그 말을/], ['처분행위(재물 교부)', /송금|이체|지급|교부|건네|빌려|입금/],
        ['재산상 손해', /손해|피해|미변제|돌려받지|갚지|반환하지|원을? 편취/], ['고의·불법영득의사', /처음부터|의사나 능력|잠적|연락(을)? (두절|회피|끊)|편취|유용|돌려막기/]] },
    embezzle: { nm: '횡령', law: '형법 제355조 제1항', phrase: '피고소인은 고소인을 위하여 보관하던 재물을 임의로 소비하고 반환을 거부하여 횡령하였습니다.',
      req: [['타인의 재물', /맡긴|맡겨|위탁|소유|보관을 부탁|대금/], ['보관자 지위', /보관|관리|맡아|수령/], ['횡령·반환거부', /반환(을|하지)? ?거부|임의로|소비|처분|사용하였|돌려주지/],
        ['불법영득의사', /개인 용도|유용|착복|자기 (것|용도)|생활비/], ['고의', /알면서|임의로|무단/]] },
    breach: { nm: '배임', law: '형법 제355조 제2항', phrase: '피고소인은 고소인의 사무를 처리하는 자로서 그 임무에 위배하여 재산상 이익을 취득하고 고소인에게 손해를 가하였습니다.',
      req: [['타인의 사무처리자', /위임|대리|업무|관리를 맡|사무|대표/], ['임무위배', /위배|위반|배반|임의로|무단|이중/], ['재산상 이익 취득', /이익|취득|챙기|챙겼|수수료|대금을 받/],
        ['본인에게 손해', /손해|피해|손실/], ['고의', /알면서|고의|임의로/]] },
    defame: { nm: '명예훼손', law: '형법 제307조', phrase: '피고소인은 공연히 사실(허위사실)을 적시하여 고소인의 명예를 훼손하였습니다.',
      req: [['공연성', /단체(방|대화)|여러 사람|게시|공개|불특정|전파|카페|밴드/], ['사실(허위사실) 적시', /사실|허위|말하|게시|퍼뜨|글을/], ['피해자 특정', /실명|이름|특정|알아볼|고소인을 지칭/],
        ['명예 훼손', /명예|평판|사회적 평가|비방/], ['고의', /알면서|고의|비방할 목적|일부러/]] },
    insult: { nm: '모욕', law: '형법 제311조', phrase: '피고소인은 공연히 고소인을 모욕하였습니다.',
      req: [['공연성', /단체(방|대화)|여러 사람|게시|공개|불특정|다른 사람들 앞/], ['모욕적 표현', /욕|모욕|비하|경멸|조롱|“|"/], ['피해자 특정', /실명|이름|특정|알아볼|고소인을 지칭/],
        ['표현 일시·장소', /\d{4}\s*[.년]/], ['고의', /알면서|고의|일부러|반복/]] },
    assault: { nm: '폭행·상해', law: '형법 제260조 제1항 / 제257조 제1항', phrase: '피고소인은 고소인의 신체에 유형력을 행사하여 폭행(상해)하였습니다.',
      req: [['유형력 행사', /때리|때렸|폭행|밀치|밀어|가격|주먹|발로|던져/], ['신체에 대한 것', /얼굴|머리|몸|신체|팔|다리|목|가슴/], ['상해 결과(상해죄)', /진단|상해|부상|치료|병원|전치/],
        ['고의', /고의|일부러|위협|화가 나/], ['인과관계', /그로 인해|때문|결과|이로 인하여/]] }
  };
  var STYLES = [['legal', '법률전문형'], ['plain', '일반형'], ['detail', '상세서술형'], ['issue', '쟁점강조형']];

  function S() { var d = D(); return d && d.struct; }
  function crimeOf(s) {
    if (s && s.crime && CRIMES[s.crime]) return s.crime;
    var c = String((s && (s.charge + ' ' + s.purpose)) || '');
    if (/횡령/.test(c)) return 'embezzle'; if (/배임/.test(c)) return 'breach'; if (/명예/.test(c)) return 'defame';
    if (/모욕/.test(c)) return 'insult'; if (/폭행|상해/.test(c)) return 'assault';
    return 'fraud';
  }

  /* ---------- ① 증거 ---------- */
  var REF_RE = /(?:\[증\s*(\d+)(?:-(\d+))?\]|증\s*제\s*(\d+)\s*호증(?:\s*-\s*(\d+))?)/g;
  function baseNo(label) { var m = String(label || '').match(/(\d+)\s*호증|\[\D*(\d+)/); return m ? +(m[1] || m[2]) : null; }
  function kindOf(ev) {
    if (ev.kind) return ev.kind;
    var t = String((ev.title || '') + ' ' + (ev.fileName || ''));
    if (/계좌|이체|거래내역|입금|송금|통장/.test(t)) return '계좌내역';
    if (/카톡|카카오|문자|메시지|대화|SNS/.test(t)) return '문자';
    if (/계약|각서|약정|영수증|차용|확인서|공정증서|등기/.test(t)) return '계약서';
    if (/녹취|녹음|통화/.test(t)) return '녹취';
    if (/진단서|소견서/.test(t)) return '진단서';
    return '사진';
  }
  /* 증거번호 다시 매기기 — 묶음(-1,-2)은 그대로 두고 앞 번호만 1부터 빈틈 없이. 본문 인용도 같이 바꾼다 */
  function renumber(d) {
    d = d || D(); if (!d || !d.evidences || !d.evidences.length) return null;
    var tplPre = '증 제', map = {}, next = 0, changed = false, seen = {};
    d.evidences.forEach(function (ev, i) {
      var b = baseNo(ev.no), sub = (String(ev.no || '').match(/호증\s*-\s*(\d+)/) || [])[1];
      var key = b == null ? 'i' + i : 'b' + b;
      if (b != null && sub == null && seen[key]) key = 'i' + i;   /* 같은 번호 중복(묶음 아님)은 따로 */
      seen[key] = 1;
      if (!(key in map)) map[key] = ++next;
      var no = tplPre + map[key] + '호증' + (sub ? '-' + sub : '');
      if (ev.no !== no) { changed = true; ev.no = no; }
      if (b != null && b !== map[key]) map['old' + b] = map[key];
    });
    if (changed && d.struct) {
      var fix = function (t) { return String(t || '').replace(/증\s*제\s*(\d+)\s*호증/g, function (m, n) { var k = map['old' + n]; return k ? '증 제' + k + '호증' : m; }); };
      var s = d.struct; s.purpose = fix(s.purpose);
      (s.facts || []).forEach(function (f) { f.body = fix(f.body); }); (s.reasons || []).forEach(function (r) { r.body = fix(r.body); });
    }
    return changed;
  }
  function refsIn(t) { var out = [], m; REF_RE.lastIndex = 0; while ((m = REF_RE.exec(String(t || '')))) out.push(+(m[1] || m[3])); return out; }
  function claims(s) {
    var out = [];
    (s.facts || []).forEach(function (f, i) { if (String(f.body || '').trim()) out.push({ path: 'fact:' + i + ':body', title: f.title || ('사실 ' + (i + 1)), body: f.body }); });
    (s.reasons || []).forEach(function (r, i) { if (String(r.body || '').trim()) out.push({ path: 'reason:' + i + ':body', title: r.title || ('이유 ' + (i + 1)), body: r.body }); });
    return out;
  }
  /* 미리보기 본문의 인용을 누르면 그 증거 별지로 — 글자는 그대로 두고 감싸기만(편집해도 원문 보존) */
  function chipify(html) {
    return String(html).replace(/\(?(\[증\s*\d+(?:-\d+)?\]|증\s*제\s*\d+\s*호증(?:\s*-\s*\d+)?)\)?/g, function (m, inner) {
      var n = (inner.match(/\d+/) || [])[0];
      return '<span class="ev-chip" data-evn="' + n + '" title="눌러서 증거 보기">' + m + '</span>';
    });
  }
  function textAll(s) { return [s.charge, s.purpose].concat((s.facts || []).map(function (f) { return f.body; }), (s.reasons || []).map(function (r) { return r.body; })).join('\n'); }

  /* ---------- ② 성립요건 점검 ---------- */
  function elements(s) {
    var C = CRIMES[crimeOf(s)], items = claims(s), all = textAll(s);
    return C.req.map(function (r) {
      var hit = null;
      items.forEach(function (c) { if (hit) return; var sents = String(c.body).split(/(?<=[.다요])\s+|\n/); sents.forEach(function (x) { if (!hit && r[1].test(x)) hit = { c: c, x: x }; }); });
      if (!hit && r[1].test(String(s.purpose || ''))) hit = { c: { path: 'purpose', title: '고소취지' }, x: String(s.purpose) };
      if (!hit) return { nm: r[0], v: '추가자료 필요', cls: 'no', why: '본문에 이 요건을 보여 주는 사실이 없습니다', path: (items[0] || {}).path || 'purpose' };
      var refs = refsIn(hit.x).concat(refsIn(hit.c.body)), x = hit.x.replace(/\s+/g, ' ').trim();
      return { nm: r[0], v: refs.length ? '확인' : '확인필요', cls: refs.length ? 'ok' : 'mid', path: hit.c.path,
        why: (function () { var y = x.replace(/\(?(?:\[증\s*\d+(?:-\d+)?\]|증\s*제\s*\d+\s*호증(?:\s*-\s*\d+)?)\)?/g, '').trim(); return (y.length > 40 ? y.slice(0, 40) + '…' : y) + (refs.length ? ' → 증 제' + refs[0] + '호증' : ' — 증거 번호 없음'); })() };
    });
  }

  /* ---------- ② 10항목 자동검수 ---------- */
  function amounts(t) { var o = []; String(t || '').replace(/금\s*([\d,]{4,})\s*원|([\d,]{5,})\s*원/g, function (m, a, b) { o.push((a || b).replace(/,/g, '')); }); return o; }
  function bad(v) { v = String(v || '').trim(); return !v || /^\[.*\]$|_{2,}/.test(v); }   /* ○○○ 가림은 채운 것으로 본다 */
  function check(s, d) {
    s = s || S(); d = d || D(); if (!s) return [];
    var all = textAll(s), C = [], ev = d.evidences || [];
    function add(n, nm, ok, msg, path) { C.push({ n: n, nm: nm, ok: ok, msg: msg, path: path }); }
    var c0 = (s.complainants || [])[0] || {}, a0 = (s.accused || [])[0] || {};
    add(1, '고소인·피고소인 인적사항', !bad(c0.name) && !bad(a0.name), bad(c0.name) ? '고소인 성명이 비었습니다' : bad(a0.name) ? '피고소인 성명이 비었습니다(모르면 "성명불상"으로)' : '고소인·피고소인 성명 있음', bad(c0.name) ? 'party:C:0:name' : 'party:A:0:name');
    var rc = String(s.recipient || '');
    add(2, '관할 경찰서', /경찰서|검찰청|지방검찰|지청/.test(rc) && !/○○|\[/.test(rc), /경찰서|검찰청/.test(rc) && !/○○|\[/.test(rc) ? rc : '수신처에 관할 경찰서(예: 평택경찰서장 귀중)를 적어 주세요', 'recipient');
    add(3, '적용 법조', /제\s*\d+\s*조/.test(all), /제\s*\d+\s*조/.test(all) ? (all.match(/형법\s*제\s*\d+\s*조[^,.\n)]{0,8}|제\s*\d+\s*조[^,.\n)]{0,8}/) || [''])[0] : '죄명 칸 또는 본문에 조문(예: ' + CRIMES[crimeOf(s)].law + ')이 없습니다', 'charge');
    var f0 = String(((s.facts || [])[0] || {}).body || '');
    var hasD = /\d{4}\s*[.년]|\d{1,2}\s*월\s*\d{1,2}\s*일/.test(f0 + ' ' + all.slice(0, 600)), hasP = /에서|소재|장소|위치|사무실|카페|매장|[가-힣]+(동|구|시|군|읍|면)\b/.test(f0);
    add(4, '범죄사실 일시·장소', hasD && hasP, hasD && hasP ? '일시·장소 있음' : (!hasD ? '범죄사실에 일시(○○○○년 ○월 ○일)가 없습니다' : '범죄사실에 장소가 없습니다'), 'fact:0:body');
    var pa = amounts(s.purpose), fa = amounts((s.facts || []).map(function (f) { return f.body; }).join(' ') + ' ' + (s.reasons || []).map(function (r) { return r.body; }).join(' '));
    var miss = pa.filter(function (a) { return fa.indexOf(a) < 0 && !(function () { var t = 0; fa.forEach(function (x) { t += +x; }); return String(t) === a; })(); });
    var acc = (all.match(/\d{2,6}-\d{2,6}-\d{2,8}/g) || []), pacc = [].concat(s.complainants || [], s.accused || []).map(function (p) { return String(p.account || ''); }).join(' ');
    var accBad = acc.filter(function (a) { return pacc && pacc.replace(/\s/g, '').length > 4 && pacc.indexOf(a) < 0; });
    add(5, '금액·계좌 일치', !miss.length && !accBad.length, miss.length ? '고소취지 금액 ' + Number(miss[0]).toLocaleString() + '원이 범죄사실에 없습니다' : accBad.length ? '본문 계좌 ' + accBad[0] + '가 당사자 계좌와 다릅니다' : '금액·계좌 맞음', miss.length ? 'purpose' : 'fact:0:body');
    var nos = ev.map(function (e, i) { return e.no || ('증 제' + (i + 1) + '호증'); }), bases = [], dup = false, seenNo = {};
    nos.forEach(function (n) { if (seenNo[n]) dup = true; seenNo[n] = 1; var b = baseNo(n); if (b != null && bases.indexOf(b) < 0) bases.push(b); });
    bases.sort(function (a, b) { return a - b; });
    var gap = bases.some(function (b, i) { return b !== i + 1; });
    var ghost = refsIn(all).filter(function (n, i, a) { return a.indexOf(n) === i && bases.indexOf(n) < 0 && !(n <= ev.length && !bases.length); });
    if (ghost.length && !dup && !gap) { add(6, '증거번호 중복·건너뜀', false, '본문이 인용한 증 제' + ghost[0] + '호증이 증거목록에 없습니다', pathOf(s, '제' + ghost[0] + '호증') || pathOf(s, '증 제' + ghost[0])); }
    else
    add(6, '증거번호 중복·건너뜀', !dup && !gap, dup || gap ? '증거번호가 ' + (dup ? '겹칩니다' : '건너뜁니다(' + bases.join('·') + ')') + ' — [번호 다시 매기기]' : (ev.length ? '증 제1호증~제' + (bases[bases.length - 1] || ev.length) + '호증 연속' : '증거 없음(사진을 넣으면 번호가 붙습니다)'), 'ev');
    var noEv = claims(s).filter(function (c) { return !refsIn(c.body).length; });
    add(7, '증거 없는 주장', !noEv.length, noEv.length ? noEv.length + '개 항목에 증거 번호가 없습니다: ' + noEv.slice(0, 2).map(function (c) { return c.title.replace(/—.*$/, '').slice(0, 14); }).join(', ') : '모든 주장에 증거 연결', noEv.length ? noEv[0].path : '');
    var caseNo = all.match(/\b(19|20)\d{2}\s*[가-힣]{1,3}\s*\d{2,7}\b/);
    add(8, '판례·조문 창작 의심', !caseNo, caseNo ? '판례 번호 "' + caseNo[0] + '"는 확인되지 않았습니다 — [판례 확인 필요]로 바꾸세요' : '확인 안 된 판례 번호 없음', caseNo ? pathOf(s, caseNo[0]) : '');
    var guilt = all.match(/반드시\s*처벌|명백한\s*범죄자|틀림없이|확실히\s*유죄|범죄자임이\s*명백|무조건\s*구속/);
    add(9, '유죄 단정 표현', !guilt, guilt ? '"' + guilt[0] + '" — "엄정히 수사하여 처벌하여 주시기 바랍니다"로' : '단정 표현 없음', guilt ? pathOf(s, guilt[0]) : '');
    var lw = all.match(/변호사|법무법인|소송대리인|대리인\s*[:：]/);
    add(10, '변호사 명의·대리 표기', !lw, lw ? '"' + lw[0] + '" — 본인 고소장에는 변호사·대리 표기를 쓰지 않습니다' : '대리 표기 없음', lw ? pathOf(s, lw[0]) : '');
    return C;
  }
  function pathOf(s, frag) {
    if (String(s.purpose || '').indexOf(frag) > -1) return 'purpose';
    var p = ''; (s.facts || []).forEach(function (f, i) { if (!p && String(f.body || '').indexOf(frag) > -1) p = 'fact:' + i + ':body'; });
    (s.reasons || []).forEach(function (r, i) { if (!p && String(r.body || '').indexOf(frag) > -1) p = 'reason:' + i + ':body'; });
    return p || 'charge';
  }

  /* ---------- 화면 도구(편집 칸) ---------- */
  function panelHTML(s, d) {
    if (!isComplaint()) return '';
    var ck = crimeOf(s), el = elements(s), ch = check(s, d), cl = claims(s), ev = d.evidences || [];
    var nOk = ch.filter(function (x) { return x.ok; }).length;
    var h = '<div class="cr-panel" id="crPanel">'
      + '<div class="cr-hd"><b>변호사식 점검</b><span>' + esc(CRIMES[ck].nm) + ' · ' + esc(CRIMES[ck].law) + '</span></div>'
      + '<div class="st-row2"><div class="st-pf"><label>범죄 유형(6대 모듈)</label><select data-cr="crime">'
      + Object.keys(CRIMES).map(function (k) { return '<option value="' + k + '"' + (k === ck ? ' selected' : '') + '>' + CRIMES[k].nm + ' (' + CRIMES[k].law.replace('형법 ', '') + ')</option>'; }).join('')
      + '</select></div><div class="st-pf"><label>문장 스타일</label><select data-cr="style">'
      + STYLES.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === (s.style || 'legal') ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('')
      + '</select></div></div>'
      + '<div class="st-pf"><label>관련 사건(중복 고소·형사 진행·민사 병행 — 없으면 비워 두세요)</label><textarea data-cr="related" rows="3" placeholder="예) 2026. 3. 평택경찰서에 같은 사건 진정 접수(사건번호 미부여)&#10;예) 서울중앙지법 2026가단○○○○ 대여금 소송 진행 중">' + esc(s.related || '') + '</textarea></div>'
      + '<div class="cr-t">범죄성립요건 점검표 <em>' + el.length + '행</em></div><table class="cr-tb"><thead><tr><th>요건</th><th>판정</th><th>근거</th></tr></thead><tbody>'
      + el.map(function (r) { return '<tr data-crgo="' + esc(r.path) + '"><td>' + esc(r.nm) + '</td><td><span class="cr-v ' + r.cls + '">' + r.v + '</span></td><td>' + esc(r.why) + '</td></tr>'; }).join('') + '</tbody></table>'
      + '<div class="cr-t">주장 ↔ 증거 연결</div><table class="cr-tb"><thead><tr><th>주장</th><th>증거</th></tr></thead><tbody>'
      + (cl.length ? cl.map(function (c) { var r = refsIn(c.body); return '<tr data-crgo="' + esc(c.path) + '"><td>' + esc(String(c.title).replace(/—.*$/, '').slice(0, 22)) + '</td><td>' + (r.length ? r.filter(function (x, i, a) { return a.indexOf(x) === i; }).map(function (n) { return '<span class="ev-chip" data-evn="' + n + '">증 ' + n + '</span>'; }).join(' ') : '<span class="cr-v no">증거 없음</span>') + '</td></tr>'; }).join('') : '<tr><td colspan="2">아직 본문이 없습니다</td></tr>')
      + '</tbody></table>'
      + '<div class="cr-t">증거목록 <em>' + ev.length + '건</em>' + (ev.length ? ' <button type="button" class="small" data-crfix="renum">번호 다시 매기기</button>' : '') + '</div>'
      + (ev.length ? '<table class="cr-tb"><thead><tr><th>번호</th><th>종류</th><th>자료</th></tr></thead><tbody>' + ev.map(function (e, i) { return '<tr><td>' + esc(e.no || ('증 제' + (i + 1) + '호증')) + '</td><td><select data-crkind="' + i + '">' + ['사진', '계좌내역', '문자', '계약서', '녹취', '진단서'].map(function (k) { return '<option' + (k === kindOf(e) ? ' selected' : '') + '>' + k + '</option>'; }).join('') + '</select></td><td>' + esc(e.title || e.fileName || '증빙') + '</td></tr>'; }).join('') + '</tbody></table>' : '<div class="st-dim">증빙 사진을 넣으면 증 제1호증부터 붙습니다.</div>')
      + '<div class="cr-t">저장 전 10항목 자동검수 <em class="' + (nOk === 10 ? 'ok' : 'mid') + '">' + nOk + ' / 10 통과</em></div><ol class="cr-ck">'
      + ch.map(function (c) { return '<li class="' + (c.ok ? 'ok' : 'no') + '" data-crgo="' + esc(c.path) + '"><b>' + (c.ok ? '✓' : '!') + ' ' + esc(c.nm) + '</b><span>' + esc(c.msg) + '</span></li>'; }).join('')
      + '</ol><p class="st-dim">판례는 확인된 것만 씁니다 — 확실치 않으면 [판례 확인 필요]로 남깁니다. 걸린 항목을 누르면 그 칸으로 갑니다.</p></div>';
    return h;
  }
  function refreshPanel() {
    var p = document.getElementById('crPanel'); if (!p) return;
    var s = S(), d = D(); if (!s) return;
    var y = p.scrollTop, ae = document.activeElement, keep = ae && p.contains(ae) ? ae.getAttribute('data-cr') : null;
    if (keep) return;   /* 이 패널에서 타이핑 중이면 다시 그리지 않는다 */
    var tmp = document.createElement('div'); tmp.innerHTML = panelHTML(s, d);
    if (tmp.firstChild) { p.replaceWith(tmp.firstChild); }
  }
  function goPath(path) {
    if (!path) return;
    if (path === 'ev') path = 'evtitle:0';
    var el = document.querySelector('#structBody [data-st="' + path + '"]') || document.querySelector('[data-st="' + path + '"]');
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('cr-flash'); setTimeout(function () { el.classList.remove('cr-flash'); }, 1800);
    try { el.focus({ preventScroll: true }); } catch (e) {}
  }
  function goEvidence(n) {
    var d = D(), idx = -1;
    (d.evidences || []).forEach(function (e, i) { if (idx < 0 && (baseNo(e.no) || i + 1) === +n) idx = i; });
    if (idx < 0) { var t = document.getElementById('ktsToast'); if (t) { t.textContent = '증 제' + n + '호증이 없습니다 — 증빙 사진을 더 넣거나 번호를 고치세요'; t.classList.add('on'); setTimeout(function () { t.classList.remove('on'); }, 2600); } return; }
    var badge = Array.prototype.filter.call(document.querySelectorAll('#previewPane .ev-badge'), function (b, i) { return i === idx; })[0];
    var pv = document.getElementById('ktsPv');
    if (badge) {
      if (pv && !pv.classList.contains('on') && typeof window.openPvFromCrime === 'function') window.openPvFromCrime();
      var pg = badge.closest('.a4-page'), sc = pg && pg.parentElement;
      while (sc && sc !== document.body && !(sc.scrollHeight > sc.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement;
      if (sc === document.body) sc = null;
      if (pg && sc) { sc.scrollTop += pg.getBoundingClientRect().top - sc.getBoundingClientRect().top - 8; }   /* 확대 미리보기(배율 적용) 안에서 바로 그 쪽으로 */
      else if (pg) pg.scrollIntoView({ block: 'start' });
      if (pg) { pg.classList.add('cr-flash'); setTimeout(function () { pg.classList.remove('cr-flash'); }, 1800); }
    }
  }

  document.addEventListener('change', function (e) {
    var el = e.target; if (!el || !el.getAttribute) return;
    var k = el.getAttribute('data-cr'), ki = el.getAttribute('data-crkind');
    var s = S(); if (!s) return;
    if (k === 'crime') { s.crime = el.value; var C = CRIMES[el.value]; if (!String(s.charge || '').trim() || /^(사기|횡령|배임|명예훼손|모욕|폭행·상해)\s*\(/.test(s.charge)) s.charge = C.nm + ' (' + C.law + ')'; }
    else if (k === 'style') s.style = el.value;
    else if (ki != null) { var ev = D().evidences[+ki]; if (ev) ev.kind = el.value; }
    else return;
    saveState(); if (k === 'crime') { var ci = document.querySelector('#structBody [data-st="charge"]'); if (ci) ci.value = s.charge; }
    renderPreviewPages(); refreshPanel();
  });
  document.addEventListener('input', function (e) {
    var el = e.target; if (!el || !el.getAttribute) return;
    if (el.getAttribute('data-cr') === 'related') { var s = S(); if (s) { s.related = el.value; saveState(); clearTimeout(refreshPanel._r); refreshPanel._r = setTimeout(renderPreviewPages, 350); } return; }
    if (el.closest && (el.closest('#structBody') || el.closest('#previewPane'))) { clearTimeout(refreshPanel._t); refreshPanel._t = setTimeout(refreshPanel, 700); }
  });
  document.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest) return;
    if (t.closest('.ev-chip')) return;   /* 칩은 아래 캡처 단계에서 처리 */
    var fx = t.closest('[data-crfix="renum"]'); if (fx) { renumber(); saveState(); if (window.__ktsRerenderEditor) window.__ktsRerenderEditor(); renderPreviewPages(); refreshPanel(); return; }
    var go = t.closest('[data-crgo]'); if (go && go.closest('#crPanel, #crGate')) { var g = document.getElementById('crGate'); if (g) g.remove(); goPath(go.getAttribute('data-crgo')); }
  });

  /* 증거 칩 — 미리보기의 다른 클릭 처리보다 먼저(캡처) 받는다 */
  document.addEventListener('click', function (e) {
    var chip = e.target && e.target.closest && e.target.closest('.ev-chip'); if (!chip) return;
    e.preventDefault(); e.stopPropagation(); goEvidence(chip.getAttribute('data-evn'));
  }, true);

  /* ---------- 저장 전 검수 관문 ---------- */
  var PASS = false;
  function gate(btn) {
    if (!isComplaint()) return true;
    if (PASS) { PASS = false; return true; }
    renumber(); saveState();
    var ch = check(), bad = ch.filter(function (x) { return !x.ok; });
    if (!bad.length) return true;
    var g = document.getElementById('crGate'); if (g) g.remove();
    g = document.createElement('div'); g.id = 'crGate'; g.className = 'cr-gate';
    g.innerHTML = '<div class="cr-box" role="dialog" aria-modal="true" aria-label="저장 전 자동검수"><b>저장 전 10항목 자동검수 — ' + (10 - bad.length) + ' / 10 통과</b>'
      + '<ol class="cr-ck">' + bad.map(function (c) { return '<li class="no" data-crgo="' + esc(c.path) + '"><b>! ' + c.n + '. ' + esc(c.nm) + '</b><span>' + esc(c.msg) + '</span></li>'; }).join('') + '</ol>'
      + '<p class="st-dim">항목을 누르면 그 칸으로 갑니다.</p><div class="cr-row"><button type="button" class="cr-fixb">고치러 가기</button><button type="button" class="cr-anyway">그래도 저장</button></div></div>';
    document.body.appendChild(g);
    g.querySelector('.cr-fixb').onclick = function () { g.remove(); var pvc = document.getElementById('ktsPvBack') || document.querySelector('#ktsPv .back'); if (pvc) pvc.click(); setTimeout(function () { goPath(bad[0].path); }, 250); };
    g.querySelector('.cr-anyway').onclick = function () { g.remove(); PASS = true; btn.click(); };
    g.addEventListener('click', function (e) { if (e.target === g) g.remove(); });
    return false;
  }
  function hookSave() {
    ['ktsPdf', 'ktsPng', 'ktsHwp', 'ktsDocx'].forEach(function (id) {
      var b = document.getElementById(id); if (!b || b.__crHook) return; b.__crHook = 1;
      b.addEventListener('click', function (e) { if (!gate(b)) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
    });
  }
  setInterval(hookSave, 1500); hookSave();

  window.KTS_CRIME = { CRIMES: CRIMES, STYLES: STYLES, crimeOf: crimeOf, kindOf: kindOf, renumber: renumber, chipify: chipify, check: check, elements: elements, panelHTML: panelHTML, refreshPanel: refreshPanel };
})();
