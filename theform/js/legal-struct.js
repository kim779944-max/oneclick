/* =========================================================================
   더양식 정밀 법률서류 (421) — 당사자 표 · 항목별 본문 · 증빙 별지 · docx
   · 증빙만 올려도 AI가 메모·증빙을 읽어 고소장을 세운다
   · 미리보기에서 글자를 눌러 그 자리에서 고친다
   · PDF / 이미지 / 한글(.hwpx) / 워드(.docx) 로 저장
   ========================================================================= */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  function doc() { return getCurrentDoc(); }
  function tpl() { return getCurrentTpl(); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function toast(m) {
    var t = $('#ktsToast'); if (!t) return;
    t.textContent = m; t.classList.add('on');
    clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('on'); }, 3200);
  }
  function ymd() { var d = new Date(); return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); }
  function today() { var d = new Date(); return d.getFullYear() + '. ' + String(d.getMonth() + 1).padStart(2, '0') + '. ' + String(d.getDate()).padStart(2, '0') + '.'; }
  /* 424 — 본문 안의 '[ … 기재 ]' 같은 자리표시자도 회색 표시 + [자리표시자 → 빈칸] 출력 대상으로 */
  function ph(h) {
    return String(h)
      .replace(/\[ [^\[\]<>\n]{1,60} \]/g, function (m) { return '<i class="st-blank st-slot" title="눌러서 채우세요">' + m + '</i>'; })
      .replace(/_{2,}/g, function (m) { return '<i class="st-slot" title="눌러서 채우세요">' + m + '</i>'; });
  }

  /* ---------- 436 빈칸 정리 — 저장 5경로 공통(서버 없이 결정적으로) ----------
     규칙: ① 빈칸(____ · [ … ] · ○○)이 남은 문장은 통째로 뺀다
           ② 내용 없는 껍데기 문장(위와 같은 경위로 … 등)도 뺀다
           ③ 남은 문장은 이어 붙이고, 앞 문장이 빠져 붕 뜬 접속어(이후·그리고…)는 떼어 낸다
           ④ 출력물에 빈 표식 0건 · 표 구조는 그대로(값만 비움)
           ⑤ 없는 숫자·날짜는 절대 지어내지 않는다(빼기만 한다) */
  var BLANK_RE = /_{2,}|\[[^\[\]\n]{0,60}\]|○○/;
  var SHELL_RE = /^(위와\s*같은\s*경위로|위와\s*같은\s*사유로\s*알게|위\s*청구취지\s*및\s*사실관계와\s*같습니다|위와\s*같습니다|이상과\s*같습니다|상기와\s*같습니다|(?:에서|에게|으로|경위로|와|과|을|를)\s)/;
  var CONN_RE = /^(이후|그\s*후|그\s*뒤|그리고|또한|그러나|하지만|그런데|따라서|그러므로|이에)\s*,?\s+/;
  function fixDates(t) {
    return String(t)
      .replace(/(\d{4}\s*년\s*\d{1,2}\s*월)\s*_{2,}\s*일(경?)/g, '$1$2')
      .replace(/(\d{4}\s*년)\s*_{2,}\s*월\s*_{2,}\s*일(경?)/g, '$1$2');
  }
  function splitSent(t) {
    return String(t).replace(/((?:다|요|음|함|됨|임|오|까|니다)[.!?])\s*/g, '$1\u0001').split('\u0001')
      .map(function (x) { return x.trim(); }).filter(Boolean);
  }
  function sweepText(t) {
    if (!t) return '';
    var lines = fixDates(t).split('\n'), out = [];
    lines.forEach(function (ln) {
      if (!ln.trim()) { if (out.length && out[out.length - 1] !== '') out.push(''); return; }
      var bm = ln.match(/^\s*(?:[•\-·▪※]|\d{1,2}[.)]|[가-하][.)]|[①-⑳])\s*/), bullet = bm ? bm[0] : '';
      var sents = splitSent(ln.slice(bullet.length)), kept = [], dropped = false;
      sents.forEach(function (x) {
        if (BLANK_RE.test(x) || SHELL_RE.test(x)) { dropped = true; return; }
        if (dropped || !kept.length && x !== sents[0]) {
          x = x.replace(CONN_RE, '');
          /* 436 r3 — 앞 문장이 빠져 가리킬 곳이 없어진 지시어를 푼다(같은 날 · 위 돈 → 돈) */
          x = x.replace(/(같은|그)\s*날\s*/g, '').replace(/(위|그)\s*(돈|금원|금액)/g, '$2').replace(/^위와\s*같이\s*/, '');
        }
        dropped = false;
        kept.push(x);
      });
      if (kept.length) out.push(bullet + kept.join(' '));
    });
    while (out.length && out[out.length - 1] === '') out.pop();
    return out.join('\n').trim();
  }
  function sweepVal(v) { v = String(v == null ? '' : v).trim(); return BLANK_RE.test(v) ? '' : v; }
  function sweepStruct(s0, d0) {
    var s = JSON.parse(JSON.stringify(s0 || {})), d = {
      docDate: sweepVal(d0.docDate) || today(), recipient: sweepVal(d0.recipient), meta: d0.meta, sections: d0.sections,
      evidences: (d0.evidences || []).map(function (ev) { var e = Object.assign({}, ev); e.title = sweepVal(e.title); e.purpose = sweepText(e.purpose); return e; })
    };
    s.charge = sweepVal(s.charge);
    s.recipient = sweepVal(s.recipient);
    s.purpose = sweepText(s.purpose);
    ['complainants', 'accused'].forEach(function (k) {
      s[k] = (s[k] || []).map(function (p) { var q = {}; Object.keys(p || {}).forEach(function (f) { q[f] = sweepVal(p[f]); }); return q; });
    });
    /* 436 r3 — 내용 없는 소항목은 출력에서 뺀다. 단 고소장·내용증명 6단(①~⑥ 제목)은 서류 골격이라 남긴다 */
    var six = /^[①②③④⑤⑥]/;
    s.facts = (s.facts || []).map(function (f) { return { label: f.label || '', title: f.title || '', body: sweepText(f.body) }; })
      .filter(function (f) { return f.body || six.test(String(f.title).trim()); });
    s.reasons = (s.reasons || []).map(function (r) { return { title: r.title || '', body: sweepText(r.body) }; })
      .filter(function (r) { return r.body || six.test(String(r.title).trim()); });
    /* 436 r3 fixes — 상대방 인적사항이 미상이면 표준 표기 '불상'(고소장 성명은 '성명불상'), 빈 입증 취지는 기본 문구 */
    var unk = { complaint: 1, civil_suit: 1, demand: 1, answer: 1 }[appState.currentType];
    s.accused.forEach(function (p) {
      if (!unk) return;
      if (!p.name) p.name = appState.currentType === 'complaint' ? '성명불상' : '불상';
      if (!p.address) p.address = '불상';
      if (!p.contact) p.contact = '불상';
    });
    d.evidences.forEach(function (e) { if (!e.purpose) e.purpose = '본문 사실관계를 뒷받침하는 자료'; });
    return { s: s, d: d };
  }
  /* 문서 상태 전체(JSON 저장용) — 현재 서류만 정리본으로 바꾼 사본 */
  function sweepState(st) {
    var c = JSON.parse(JSON.stringify(st)), cur = c.docs[c.currentType];
    if (cur && cur.struct) { var r = sweepStruct(cur.struct, cur); cur.struct = r.s; cur.evidences = r.d.evidences; cur.recipient = r.d.recipient; }
    return c;
  }
  window.sweepEmpty = function (text) { return sweepText(text); };
  window.__ktsSweep = { text: sweepText, struct: sweepStruct, state: sweepState, BLANK_RE: BLANK_RE };
  var SWEEP = false;   /* true = 출력용(빈칸 없는) 화면으로 그린다 */
  window.__ktsRerenderEditor = function () { try { renderEditor(); } catch (e) { console.warn(e); } };
  window.__ktsSweepRender = function (on) { SWEEP = !!on; try { renderStructured(); } catch (e) { console.warn(e); } };

  /* 436 — 날짜·장소·경위 빈칸 슬롯(본문이 비어 있을 때만, 저장되지 않는 안내 틀) */
  var SLOT_TPL = {
    complaint: ['범행 일시는 ____년 __월 __일경입니다. 범행 장소는 ____입니다.',
      '고소인은 ____년 __월 __일경 피고소인을 처음 만났습니다. 처음 만난 곳은 ____입니다. 고소인은 ____ 경위로 피고소인을 알게 되었습니다.'],
    demand: ['약정 일시는 ____년 __월 __일경입니다. 약정 장소는 ____입니다.',
      '청구인은 ____년 __월 __일경 피청구인을 처음 만났습니다. 처음 만난 곳은 ____입니다. 청구인은 ____ 경위로 피청구인을 알게 되었습니다.']
  };
  function slotTpl(i) { var a = SLOT_TPL[appState.currentType]; return (a && a[i]) || ''; }
  function nl2br(s) { var h = ph(esc(s)).replace(/\n/g, '<br/>'); return window.KTS_CRIME ? KTS_CRIME.chipify(h) : h; }   /* 455 — (증 제N호증) 인용을 누르면 그 증거로 */
  /* 증빙 번호: AI가 묶어 준 번호(증 제1호증-1)를 우선 쓰고, 없으면 자동 번호 */
  function evLabel(i) {
    var ev = doc().evidences[i];
    return (ev && ev.no) ? ev.no : formatEvidenceLabel(i);
  }

  /* ---------- 서류별 머리말 ---------- */
  var TYPES = {
    /* 445 — 대표님 옛 고소장 결: 인적사항 → 고소취지 → 당사자 관계 및 사건 개요 → 피해 상황 → 법률적 평가 → 결론 및 요청사항 → 입증자료
       → 무고 서약 → 「2025년 9월 2일 / 고소인 ○○○ (인) / ○○경찰서장 귀중」 */
    complaint: {
      partyHeading: '1. 고소인·피고소인 인적사항', pLabel: '고소인', dLabel: '피고소인', pRole: '(피해자)',
      purposeHeading: '2. 고 소 취 지', factsHeading: '3. 당사자 관계 및 사건 개요', reasonsHeading: '4~6. 피해 상황 · 법률적 평가 · 결론 및 요청사항',
      reasonSections: 4,   /* 이유 항목을 4·5·6 번 큰 제목으로(제목은 아래 고정 목록) */
      evHeading: '7. 입 증 자 료 (첨부 서류 목록)', noPrefix: '증 제', noSuffix: '호증',
      signLabel: '고 소 인', recipientStd: '○○경찰서장 귀중',
      oath: '본 고소장에 기재한 내용은 고소인이 알고 있는 지식과 경험을 바탕으로 모두 사실대로 작성하였으며, 만일 허위사실을 고소하였을 때에는 형법 제156조 무고죄로 처벌받을 것임을 서약합니다.',
      chargeHint: '예: 형법 제347조 제1항(사기)', recipientHint: '예: 평택경찰서장 귀중',
      factsDefault: [ /* 424 — 6단 구조 ①~⑤ (⑥은 고소이유 첫 항목) */
        { label: '가', title: '① 범행의 시점과 장소', body: '' },
        { label: '나', title: '② 관계 및 알게 된 경위', body: '' },
        { label: '다', title: '③ 약정·거래 조건', body: '' },
        { label: '라', title: '④ 범죄라고 인식한 이유 — 기망의 고의, 처음부터 변제·이행할 의사와 능력의 결여, 상습성·계획성, 피해 규모', body: '' },
        { label: '마', title: '⑤ 현 상태 — 미변제액, 피해 지속, 연락 회피, 추가 피해 우려', body: '' }
      ],
      reasonsDefault: [
        { title: '피해 상황', body: '' },
        { title: '⑥ 법률적 평가 및 관련 법리', body: '' },
        { title: '결론 및 요청사항', body: '' }
      ]
    },
    civil_suit: {
      partyHeading: '1. 당사자 표시', pLabel: '원고', dLabel: '피고', pRole: '',
      purposeHeading: '2. 청 구 취 지', factsHeading: '3. 청 구 원 인', reasonsHeading: '4. 입증 및 보충 설명',
      evHeading: '5. 입 증 방 법 (첨부 서류 목록)', noPrefix: '갑 제', noSuffix: '호증',
      chargeHint: '예: 대여금 청구의 소', recipientHint: '예: 서울중앙지방법원 귀중',
      factsDefault: [
        { label: '1', title: '당사자 지위 및 계약·거래 경위', body: '' },
        { label: '2', title: '피고의 채무불이행 또는 불법행위', body: '' },
        { label: '3', title: '손해액·청구액 산정', body: '' }
      ],
      reasonsDefault: [{ title: '입증자료 설명', body: '' }]
    },
    answer: {
      partyHeading: '1. 당사자 표시', pLabel: '원고', dLabel: '피고(제출인)', pRole: '',
      purposeHeading: '2. 답 변 취 지', factsHeading: '3. 답 변 원 인', reasonsHeading: '4. 보충 설명',
      evHeading: '5. 입 증 방 법 (첨부 서류 목록)', noPrefix: '을 제', noSuffix: '호증',
      chargeHint: '예: 2026가단12345 대여금 청구의 소', recipientHint: '예: 서울중앙지방법원 귀중',
      factsDefault: [
        { label: '1', title: '원고 청구원인에 대한 인정·부인', body: '' },
        { label: '2', title: '피고의 항변 사유', body: '' }
      ],
      reasonsDefault: [{ title: '입증자료 설명', body: '' }]
    },
    opinion: {
      partyHeading: '1. 제출인 표시', pLabel: '제출인', dLabel: '상대방', pRole: '',
      purposeHeading: '2. 의 견 요 지', factsHeading: '3. 상세 의견 및 사실관계', reasonsHeading: '4. 근거 및 요청 사항',
      evHeading: '5. 입 증 방 법 (첨부 서류 목록)', noPrefix: '증빙 ', noSuffix: '',
      chargeHint: '예: 의견서', recipientHint: '예: ○○기관장 귀하',
      factsDefault: [{ label: '1', title: '사실관계', body: '' }],
      reasonsDefault: [{ title: '요청 사항', body: '' }]
    },
    /* 445 — 대표님 옛 내용증명 결: 맨 위 수신인 → 발신인 → 「제목 : ○○의 건」 → 번호 문단(사실 → 위반 → 7일 이내 요구 → 미이행 시 법적 조치·비용)
       → 「본 내용증명은 … 증거자료」 → 날짜 → 발신인 ○○○ (인). 끝머리 수신처 없음 */
    demand: {
      partyHeading: '1. 수신인·발신인', pLabel: '발신인', dLabel: '수신인', pRole: '', recvFirst: true,
      purposeHeading: '2. 통 지 요 지', factsHeading: '3. 사실관계', reasonsHeading: '4~6. 위반 사실 · 요구사항 · 미이행 시 조치',
      reasonSections: 4, chargeAsSubject: true, noBottomRecipient: true,
      evHeading: '7. 첨 부 서 류', noPrefix: '갑 제', noSuffix: '호증',
      signLabel: '발 신 인', recipientStd: '○○○ 귀하',
      oath: '본 내용증명은 향후 민사·형사 절차에서 증거자료로 제출될 것임을 알려드립니다.',
      chargeHint: '제목 — 예: 대여금 반환 청구 및 법적 조치 예고', recipientHint: '예: 홍길동 귀하',
      factsDefault: [ /* 424 — 6단 구조 ①~⑤ (⑥은 최고 첫 항목) */
        { label: '1', title: '① 약정의 시점과 장소', body: '' },
        { label: '2', title: '② 관계 및 알게 된 경위', body: '' },
        { label: '3', title: '③ 약정·거래 조건', body: '' },
        { label: '4', title: '④ 위법·불이행이라고 인식한 이유 — 기망, 허위 약속, 변제 회피, 상습성, 피해 규모', body: '' },
        { label: '5', title: '⑤ 현 상태 — 미지급 금액, 최고 이력, 연락 상태', body: '' }
      ],
      reasonsDefault: [
        { title: '⑥ 위반·불이행 사실과 관련 법리', body: '' },
        { title: '요구사항 — 본 통지 도달일로부터 7일 이내', body: '' },
        { title: '미이행 시 법적 조치 및 비용 청구', body: '' }
      ]
    },
    /* 445 — 대표님 옛 진정서 결: 진정인 → 피진정인 → 진정 취지 → 사건 경위 → 부당한 점 → 요청 사항(~할 것) → 날짜 → 진정인 ○○○ (인) → ○○경찰서장 귀중 */
    petition: {
      partyHeading: '1. 진정인·피진정인', pLabel: '진정인', dLabel: '피진정인', pRole: '',
      purposeHeading: '2. 진 정 취 지', factsHeading: '3. 사건 경위', reasonsHeading: '4~5. 부당한 점 · 요청 사항',
      reasonSections: 4,
      evHeading: '6. 첨 부 자 료', noPrefix: '증 제', noSuffix: '호증',
      signLabel: '진 정 인', recipientStd: '○○경찰서장 귀중',
      chargeHint: '예: 사기 사건(2025형제○○○○) 재수사 요청', recipientHint: '예: 안산경찰서장 귀중',
      factsDefault: [
        { label: '1', title: '사건 경위', body: '' },
        { label: '2', title: '쟁점 및 의혹', body: '' }
      ],
      reasonsDefault: [
        { title: '부당한 점 및 근거', body: '' },
        { title: '요청 사항', body: '' }
      ]
    },
    tax_explain: {
      partyHeading: '1. 제출인 표시', pLabel: '제출인', dLabel: '과세관청', pRole: '',
      purposeHeading: '2. 소 명 요 지', factsHeading: '3. 소 명 이 유', reasonsHeading: '4. 추가 소명 및 요청',
      evHeading: '5. 입 증 방 법 (첨부 서류 목록)', noPrefix: '증빙 ', noSuffix: '',
      chargeHint: '예: 2024년 귀속 인정상여 342,919,014원', recipientHint: '예: 경기광주세무서장 귀하',
      factsDefault: [
        { label: '1', title: '과세처분 대상이 아닌 이유', body: '' },
        { label: '2', title: '실질 운영자·귀속자', body: '' },
        { label: '3', title: '사건 경위 및 사실관계', body: '' }
      ],
      reasonsDefault: [{ title: '요청 사항', body: '' }]
    }
  };
  function T() { return TYPES[appState.currentType] || TYPES.complaint; }

  /* 당사자 칸 — 기본은 개인(성명·주민번호·계좌·주소·연락처). 기관이 상대인 서류는 dFields 로 바꾼다 */
  var P_FIELDS = [
    { k: 'name', l: '성명' },
    { k: 'rrn', l: '주민번호', e: '주민(생년)번호', opt: 1 },
    { k: 'account', l: '계좌', opt: 1 },
    { k: 'address', l: '주소' },
    { k: 'contact', l: '연락처' }
  ];
  TYPES.tax_explain.dFields = [
    { k: 'name', l: '기관명' },
    { k: 'dept', l: '담당 부서', e: '담당 부서(과·팀)', opt: 1 },
    { k: 'address', l: '주소' },
    { k: 'contact', l: '연락처' }
  ];
  function fieldsOf(group) { var t = T(); return (group === 'D' ? t.dFields : t.cFields) || P_FIELDS; }
  function blankField() { return { name: '', rrn: '', account: '', address: '', contact: '' }; }
  function blankStruct(type) {
    var t = TYPES[type] || TYPES.complaint;
    var td = DOC_TEMPLATES[type] || DOC_TEMPLATES.complaint;
    return {
      on: true,
      title: td.title,
      charge: '',
      recipient: td.defaultRecipient || '',
      purpose: '',
      complainants: [blankField()],
      accused: [blankField()],
      facts: JSON.parse(JSON.stringify(t.factsDefault)),
      reasons: JSON.parse(JSON.stringify(t.reasonsDefault)),
      notes: []
    };
  }
  /* 446 — 소제목 고정: 항목 제목은 TYPES 의 기본 목록만 쓴다.
     같은 제목이면 그 칸에, 아니면 순서대로(넘치면 마지막 칸 본문에 이어 붙임).
     제목만 있고 본문이 없던 문장은 본문으로 내린다 — 사용자의 문장이 소제목이 되지 않게. */
  function fixedItems(src, defs, keepTitle) {
    var out = JSON.parse(JSON.stringify(defs || []));
    if (!out.length) return out;
    var norm = function (x) { return String(x || '').replace(/\s+/g, '').trim(); };
    (src || []).forEach(function (it, i) {
      it = it || {};
      var ttl = String(it.title || '').trim(), body = String(it.body || '').trim();
      var k = -1;
      out.forEach(function (d, n) { if (k < 0 && norm(d.title) && norm(d.title) === norm(ttl)) k = n; });
      if (k < 0) {
        if (ttl && !body) body = ttl;
        else if (ttl && keepTitle && body.indexOf(ttl) < 0) body = ttl + '\n' + body; /* 옛 저장분: 대표님이 쓴 제목 문장도 본문 첫 줄로 살림 */
        k = Math.min(i, out.length - 1);
      }
      if (!body) return;
      out[k].body = out[k].body ? out[k].body + '\n' + body : body;
    });
    return out;
  }
  function ensure() {
    var d = doc();
    if (!d.struct) d.struct = blankStruct(appState.currentType);
    var s = d.struct;
    if (!Array.isArray(s.facts)) s.facts = [];
    if (!Array.isArray(s.reasons)) s.reasons = [];
    if (!Array.isArray(s.complainants)) s.complainants = [blankField()];
    if (!Array.isArray(s.accused)) s.accused = [blankField()];
    if (!Array.isArray(s.notes)) s.notes = [];
    if (!d.docDate) d.docDate = today();
    /* 424 — 본문이 아직 비어 있는 고소장·내용증명은 새 6단 제목으로 갈아 끼운다(쓴 글자는 건드리지 않음) */
    var ty = appState.currentType;
    if ((ty === 'complaint' || ty === 'demand') && !s.v6) {
      var empty = s.facts.concat(s.reasons).every(function (x) { return !String((x && x.body) || '').trim(); });
      if (empty) { var t6 = TYPES[ty]; s.facts = JSON.parse(JSON.stringify(t6.factsDefault)); s.reasons = JSON.parse(JSON.stringify(t6.reasonsDefault)); }
      s.v6 = 1;
    }
    /* 445 — 대표님 문서체로 바뀐 고정 제목: 옛 이유 제목을 새 칸으로 옮긴다(본문은 그대로) */
    if (!s.v445 && TYPES[ty]) {
      if (ty === 'complaint' || ty === 'demand') {
        var REN = { '⑥ 관련 판례 및 법리': ty === 'demand' ? '⑥ 위반·불이행 사실과 관련 법리' : '⑥ 법률적 평가 및 관련 법리',
          '수사의 필요성과 처벌 희망': '결론 및 요청사항', '최고 및 미이행 시 조치': '미이행 시 법적 조치 및 비용 청구' };
        s.reasons.forEach(function (r) { if (r && REN[r.title]) r.title = REN[r.title]; });
        s.reasons = fixedItems(s.reasons, TYPES[ty].reasonsDefault, 1);
      }
      if (ty === 'demand' && /청\s*구\s*서/.test(s.title || '') && DOC_TEMPLATES.demand) s.title = DOC_TEMPLATES.demand.title;
      if (ty === 'complaint' && /^○.*귀하\s*$/.test(s.recipient || '')) s.recipient = TYPES.complaint.recipientStd;
      s.v445 = 1;
    }
    /* 446 — 어제까지 저장된 서류:입력 문장이 올라간 소제목을 고정 목록으로 되돌린다(본문은 그대로 살림) */
    if (!s.v446 && TYPES[ty]) {
      var tt = TYPES[ty];
      var fixedT = tt.factsDefault.concat(tt.reasonsDefault).map(function (x) { return x.title; });
      var off = s.facts.concat(s.reasons).some(function (x) { return x && x.title && fixedT.indexOf(x.title) < 0; });
      if (off) { s.facts = fixedItems(s.facts, tt.factsDefault, 1); s.reasons = fixedItems(s.reasons, tt.reasonsDefault, 1); }
      s.v446 = 1;
    }
    return s;
  }

  /* ---------- 값 넣기/빼기 ---------- */
  function setPath(path, val) {
    var s = ensure(), d = doc(), p = path.split(':');
    if (p[0] === 'party') {
      var arr = p[1] === 'C' ? s.complainants : s.accused;
      var item = arr[+p[2]] || (arr[+p[2]] = blankField());
      item[p[3]] = val;
    } else if (p[0] === 'fact') {
      var f = s.facts[+p[1]] || (s.facts[+p[1]] = { label: '', title: '', body: '' });
      f[p[2]] = val;
    } else if (p[0] === 'reason') {
      var r = s.reasons[+p[1]] || (s.reasons[+p[1]] = { title: '', body: '' });
      r[p[2]] = val;
    } else if (p[0] === 'docDate') { d.docDate = val; }
    else { s[p[0]] = val; }
    saveState();
  }
  function getPath(path) {
    var s = ensure(), d = doc(), p = path.split(':');
    if (p[0] === 'party') { var it = (p[1] === 'C' ? s.complainants : s.accused)[+p[2]] || {}; return it[p[3]] || ''; }
    if (p[0] === 'fact') { var f = s.facts[+p[1]] || {}; return f[p[2]] || ''; }
    if (p[0] === 'reason') { var r = s.reasons[+p[1]] || {}; return r[p[2]] || ''; }
    if (p[0] === 'docDate') return d.docDate || '';
    return s[p[0]] || '';
  }

  /* ---------- 편집 화면 ---------- */
  function partyFieldHTML(group, idx, field, label) {
    var path = 'party:' + group + ':' + idx + ':' + field;
    return '<div class="st-pf"><label>' + label + '</label><input type="text" data-st="' + path + '" value="' + esc(getPath(path)) + '" /></div>';
  }
  function partyBlockHTML(group, idx) {
    var isC = group === 'C';
    var head = isC ? T().pLabel : T().dLabel;
    return '<div class="st-party">'
      + '<div class="st-party-hd"><b>' + head + ' ' + (idx + 1) + '</b>'
      + (idx > 0 ? '<button type="button" class="small danger" data-stdel="party:' + group + ':' + idx + '">삭제</button>' : '')
      + '</div>'
      + '<div class="st-pgrid">'
      + fieldsOf(group).filter(function (f) { return f.k !== 'address'; }).map(function (f) { return partyFieldHTML(group, idx, f.k, f.e || f.l); }).join('')
      + '</div>'
      + partyFieldHTML(group, idx, 'address', '주소')
      + '</div>';
  }
  function itemBlockHTML(kind, idx) {
    var isFact = kind === 'fact';
    var it = isFact ? (ensure().facts[idx] || {}) : (ensure().reasons[idx] || {});
    var n = isFact ? ensure().facts.length : ensure().reasons.length;
    return '<div class="st-item">'
      + '<div class="st-item-hd">'
      + (isFact
        ? '<input class="st-lbl" type="text" data-st="fact:' + idx + ':label" value="' + esc(it.label || '') + '" placeholder="가" />'
        : '<span class="st-no">' + (idx + 1) + ')</span>')
      + '<input class="st-ttl" type="text" data-st="' + kind + ':' + idx + ':title" value="' + esc(it.title || '') + '" placeholder="항목 제목" />'
      + '<span class="st-mv">'
      + '<button type="button" class="small" data-stmv="' + kind + ':' + idx + ':-1" ' + (idx === 0 ? 'disabled' : '') + '>▲</button>'
      + '<button type="button" class="small" data-stmv="' + kind + ':' + idx + ':1" ' + (idx === n - 1 ? 'disabled' : '') + '>▼</button>'
      + '<button type="button" class="small danger" data-stdel="' + kind + ':' + idx + '">삭제</button>'
      + '</span>'
      + '</div>'
      + '<textarea data-st="' + kind + ':' + idx + ':body" placeholder="' + esc(isFact ? (slotTpl(idx) || '날짜·금액·계좌·증빙번호를 넣어 사실관계를 적으세요.') : '판단 근거와 관련 증빙을 적으세요.') + '">' + esc(it.body || '') + '</textarea>'
      + '</div>';
  }

  function renderEditor() {
    var host = $('#structBody'); if (!host) return;
    var s = ensure(), d = doc(), t = T();
    var evCount = d.evidences.length;
    var h = '';
    h += '<div class="st-row2">'
      + '<div class="st-pf"><label>죄명 / 사건명</label><input type="text" data-st="charge" value="' + esc(s.charge) + '" placeholder="' + esc(t.chargeHint) + '" /></div>'
      + '<div class="st-pf"><label>작성일자</label><input type="text" data-st="docDate" value="' + esc(d.docDate || '') + '" /></div>'
      + '</div>';
    h += '<div class="st-pf"><label>수신처 (관서·법원·상대방)</label><input type="text" data-st="recipient" value="' + esc(s.recipient) + '" placeholder="' + esc(t.recipientHint) + '" /></div>';
    h += '<div class="st-sec"><b>' + t.partyHeading + '</b>' + (s.complainants.length > 1 ? '' : '') + '</div>';
    s.complainants.forEach(function (_, i) { h += partyBlockHTML('C', i); });
    h += '<button type="button" class="small" data-stadd="party:C">+ ' + t.pLabel + ' 추가</button>';
    s.accused.forEach(function (_, i) { h += partyBlockHTML('A', i); });
    h += '<button type="button" class="small" data-stadd="party:A">+ ' + t.dLabel + ' 추가</button>';
    h += '<div class="st-sec"><b>' + t.purposeHeading + '</b></div>';
    h += '<textarea data-st="purpose" placeholder="' + esc(t.pLabel) + '는 ' + (appState.currentType === 'complaint' ? '피고소인을 ○○죄로 고소하오니 처벌하여 주시기 바랍니다.' : '상대방에게 청구·요청하는 취지를 한 문단으로 적으세요.') + '">' + esc(s.purpose) + '</textarea>';
    h += '<div class="st-sec"><b>' + t.factsHeading + '</b></div>';
    s.facts.forEach(function (_, i) { h += itemBlockHTML('fact', i); });
    h += '<button type="button" class="small" data-stadd="fact">+ 항목 추가</button>';
    h += '<div class="st-sec"><b>' + t.reasonsHeading + '</b></div>';
    s.reasons.forEach(function (_, i) { h += itemBlockHTML('reason', i); });
    h += '<button type="button" class="small" data-stadd="reason">+ 항목 추가</button>';
    h += '<div class="st-sec"><b>' + t.evHeading.replace(/ \\(.*\\)/, '') + '</b> <span class="st-dim">증빙 ' + evCount + '장 · 별지 자동 첨부</span></div>';
    if (evCount) {
      h += '<div class="st-evlist">';
      d.evidences.forEach(function (ev, i) { h += '<span>' + esc(evLabel(i)) + ' ' + esc(ev.title || '증빙') + '</span>'; });
      h += '</div>';
    } else {
      h += '<div class="st-dim">아직 증빙이 없습니다. 위 [증빙 사진·PDF 넣기]로 사진을 넣으면 별지로 붙습니다.</div>';
    }
    if (s.notes && s.notes.length) {
      h += '<div class="st-notes"><b>확인·보완할 것</b><ul>' + s.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul></div>';
    }
    host.innerHTML = h;
    if (window.KTS_CRIME && appState.currentType === 'complaint') host.insertAdjacentHTML('afterbegin', KTS_CRIME.panelHTML(s, d));   /* 455 */
    var c1 = $('#cardMeta'), c2 = $('#cardSec');
    if (c1) c1.style.display = 'none';
    if (c2) c2.style.display = 'none';
  }

  /* ---------- 미리보기 (A4 쪽 나눔) ---------- */
  var PAGE_W_MM = 210, PAD_MM = 16;
  var mmpx = function (mm) { return mm * (96 / 25.4); };
  var MAXH = mmpx(297) - mmpx(PAD_MM) * 2 - mmpx(9);

  function partyCellHTML(item, group, idx) {
    function line(field, label, prefix) {
      var v = item[field] || '';
      return '<div class="st-pl"><span class="st-pfx">' + label.replace(/ :$/, '') + '</span><span class="st-col">:</span>'
        + '<span contenteditable="true" data-st="party:' + group + ':' + idx + ':' + field + '" title="눌러서 바로 고치세요">'
        + (v ? ph(esc(v)) : (SWEEP ? '' : '<i class="st-blank st-slot">[ ' + label.replace(/ :$/, '') + ' 기재 ]</i>')) + '</span></div>';
    }
    return fieldsOf(group).filter(function (f) { return !(SWEEP && f.k !== 'name' && !item[f.k]); }).map(function (f) { return line(f.k, f.l + ' :'); }).join('');
  }

  /* 424 — 끝머리 수신처: 미기재([ … ])면 표준 서식 문구를 회색 자리표시로, 내용증명은 '수 신 인 : … 귀하' */
  function toLine(r) {
    var ty = appState.currentType, raw = String(r || '').trim();
    var blank = !raw || /^\[.*\]$/.test(raw);
    var std = T().recipientStd || (ty === 'demand' ? '○○○ 귀하' : '○○ 귀중');
    if (blank && SWEEP) return ty === 'demand' ? '수 신 인 : ' : '';
    var v = blank ? '<i class="st-blank" title="눌러서 바로 고치세요">' + std + '</i>' : esc(raw) + (ty === 'demand' && !/(귀하|귀중)\s*$/.test(raw) ? ' 귀하' : '');
    return (ty === 'demand' ? '수 신 인 : ' : '') + v;
  }
  /* 445 — 대표님 문서체 공통 도우미 */
  function fmtDate(v) {   /* 2026. 12. 08. → 2026년 12월 8일 (대표님 서류 날짜 꼴) */
    var m = String(v || '').match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
    return m ? m[1] + '년 ' + (+m[2]) + '월 ' + (+m[3]) + '일' : String(v || '');
  }
  function signDate(d) { var v = d.docDate || today(); return T().signLabel ? fmtDate(v) : v; }
  function chargeText(s) {   /* 내용증명은 「제목 : ○○의 건」 */
    var c = String(s.charge || '').trim();
    if (!c) return '';
    return T().chargeAsSubject ? '제목 : ' + c + (/건\s*$/.test(c) ? '' : '의 건') : c;
  }
  function signLabelOf() {
    var ty = appState.currentType;
    return T().signLabel || (ty === 'civil_suit' ? '원 고' : '제출인');
  }
  /* 당사자 순서 — 내용증명은 수신인이 먼저 */
  function partyGroups(s) {
    var t = T(), C = { g: 'C', list: s.complainants, label: t.pLabel, role: t.pRole || '' }, A = { g: 'A', list: s.accused, label: t.dLabel, role: '' };
    return t.recvFirst ? [A, C] : [C, A];
  }
  /* 11장 P2 — 「5. ⑥ 법률적 평가」·「가. ① 범행의 시점」처럼 번호가 두 겹이 되지 않게(앞 번호 하나만) */
  function one(t) { return String(t || '').replace(/^\s*[①-⑳]\s*/, ''); }
  function reasonHead(i, r) { return (T().reasonSections + i) + '. ' + one(r.title); }

  function buildBlocks(s, d) {
    var t = T(), blocks = [];
    var cl = chargeText(s);
    blocks.push({
      html: '<div class="a4-title">' + esc(s.title || tpl().title) + '</div>'
        + (cl ? '<div class="st-subline' + (t.chargeAsSubject ? ' st-subject' : '') + '">' + esc(cl) + '</div>' : ''),
      keep: true
    });
    /* 당사자 표 */
    var rows = '';
    partyGroups(s).forEach(function (G) {
      G.list.forEach(function (p, i) {
        rows += '<tr><td class="st-c1">' + esc(G.label) + ' ' + (i + 1) + G.role + '</td><td class="st-c2">' + partyCellHTML(p, G.g, i) + '</td></tr>';
      });
    });
    blocks.push({
      html: '<div class="a4-h2">' + esc(t.partyHeading) + '</div>'
        + '<table class="a4-table st-ptable"><colgroup><col style="width:22%"/><col style="width:78%"/></colgroup><tbody>' + rows + '</tbody></table>'
    });
    /* 취지 */
    blocks.push({
      html: '<div class="a4-h2">' + esc(t.purposeHeading) + '</div>'
        + '<div class="a4-sec-body" contenteditable="true" data-st="purpose" title="눌러서 바로 고치세요">' + (s.purpose ? nl2br(s.purpose) : (SWEEP ? '' : '<i class="st-blank st-slot">[ 취지를 적어 주세요 ]</i>')) + '</div>'
    });
    /* 사실 */
    blocks.push({ html: '<div class="a4-h2">' + esc(t.factsHeading) + '</div>' });
    s.facts.forEach(function (f, i) {
      if (SWEEP && !String(f.body || '').trim()) return;   /* 455·436 — 빈 항목은 제목째 뺀다([ 내용 ] 빈칸으로 나가지 않게) */
      blocks.push({
        html: '<div class="st-fact' + (SWEEP && !f.body ? ' st-empty' : '') + '">'
          + '<b class="st-fl"><span contenteditable="true" data-st="fact:' + i + ':label">' + esc(f.label || '') + '</span>' + (/^\d+$/.test(String(f.label || '').trim()) ? ')' : '.') + ' </b>'
          + '<b class="st-ft"><span contenteditable="true" data-st="fact:' + i + ':title">' + esc(f.label ? one(f.title) : (f.title || '')) + '</span></b> '
          + '<span class="st-fb" contenteditable="true" data-st="fact:' + i + ':body">' + (f.body ? nl2br(f.body) : (SWEEP ? '' : (slotTpl(i) ? nl2br(slotTpl(i)) : '<i class="st-blank st-slot">[ 내용 ]</i>'))) + '</span>'
          + '</div>'
      });
    });
    /* 이유 */
    if (s.reasons.length && t.reasonSections) {
      /* 445 — 피해 상황·법률적 평가·결론(내용증명: 위반·요구·미이행 조치)을 각각 큰 제목으로. 제목은 고정 목록(446) */
      s.reasons.forEach(function (r, i) {
        blocks.push({
          html: '<div class="a4-h2">' + (t.reasonSections + i) + '. <span contenteditable="true" data-st="reason:' + i + ':title" title="눌러서 바로 고치세요">' + esc(one(r.title)) + '</span></div>'
            + '<div class="a4-sec-body st-rb" contenteditable="true" data-st="reason:' + i + ':body" title="눌러서 바로 고치세요">' + (r.body ? nl2br(r.body) : (SWEEP ? '' : '<i class="st-blank st-slot">[ 내용 ]</i>')) + '</div>'
        });
      });
    } else if (s.reasons.length) {
      blocks.push({ html: '<div class="a4-h2">' + esc(t.reasonsHeading) + '</div>' });
      s.reasons.forEach(function (r, i) {
        blocks.push({
          html: '<div class="st-reason">'
            + '<b class="st-rt"><span>' + (i + 1) + ')</span> <span contenteditable="true" data-st="reason:' + i + ':title">' + esc(r.title || '') + '</span></b>'
            + ' <span class="st-rb" contenteditable="true" data-st="reason:' + i + ':body">' + (r.body ? nl2br(r.body) : (SWEEP ? '' : '<i class="st-blank st-slot">[ 내용 ]</i>')) + '</span>'
            + '</div>'
        });
      });
    }
    /* 증빙 목록 */
    var evRows = '';
    d.evidences.forEach(function (ev, i) {
      evRows += '<tr><td class="st-c1">' + esc(evLabel(i)) + '</td><td class="st-ck">' + esc(window.KTS_CRIME ? KTS_CRIME.kindOf(ev) : '') + '</td><td class="st-c2">' + esc(ev.title || '증빙자료') + '</td><td class="st-c3">' + esc(ev.purpose || '') + '</td></tr>';
    });
    if (evRows) {
      blocks.push({
        html: '<div class="a4-h2">' + esc(t.evHeading) + '</div>'
          + '<table class="a4-table st-etable"><colgroup><col style="width:19%"/><col style="width:13%"/><col style="width:26%"/><col style="width:42%"/></colgroup>'
          + '<thead><tr><th>증 호 증</th><th>증거의 종류</th><th>자 료</th><th>입 증 취 지</th></tr></thead><tbody>' + evRows + '</tbody></table>'
          + '<p class="st-evnote">※ 위 증빙 ' + d.evidences.length + '건은 본문 뒤에 증빙 별지로 한 장씩 이어 붙습니다(쪽 번호는 별지 포함 전체 기준).</p>'
      });
    }
    /* 455 — 관련 사건(중복 고소·형사 진행·민사 병행) — 적었을 때만 절을 만든다(436) */
    if (appState.currentType === 'complaint' && String(s.related || '').trim()) {
      blocks.push({ html: '<div class="a4-h2">8. 관 련 사 건</div><div class="a4-sec-body" contenteditable="true" data-st="related" title="눌러서 바로 고치세요">' + nl2br(String(s.related).trim()) + '</div>' });
    }
    /* 서명 */
    var signNames = s.complainants.filter(function (p) { return p.name; }).map(function (p) { return p.name + ' (인)'; }).join(' &nbsp;&nbsp; ');
    var signLabel = signLabelOf();
    var signHtml = (t.oath ? '<p class="st-oath">' + esc(t.oath) + '</p>' : '')
      + '<div class="a4-sign">' + esc(signDate(d)) + '<br/>'
        + (signNames ? signLabel + ' &nbsp; ' + signNames : signLabel + ' : ' + (SWEEP ? '<span class="st-signsp"></span>' : '____________________') + ' (인)')
        + '</div>';
    var toHtml = '<div class="a4-to">' + toLine(SWEEP ? s.recipient : (s.recipient || tpl().defaultRecipient || '')) + '</div>';
    /* 424 — 내용증명은 수신인 표시를 날짜·발신인 날인 위에(표준 서식 순서), 나머지는 날인 아래 관서·법원 */
    /* 445 — 내용증명은 수신인이 맨 위에 있으므로 끝머리 수신처를 찍지 않는다(대표님 서류 그대로) */
    blocks.push({ html: t.noBottomRecipient ? signHtml : signHtml + toHtml });
    return blocks;
  }

  function measureHost() {
    var h = document.getElementById('stMeasure');
    if (!h) {
      h = document.createElement('div');
      h.id = 'stMeasure';
      h.className = 'a4-page st-measure';
      document.body.appendChild(h);
    }
    h.innerHTML = '';
    return h;
  }

  function heightOf(items, host) {
    var wrap = document.createElement('div');
    wrap.innerHTML = '<div class="st-body"></div>';
    host.appendChild(wrap);
    var el = wrap.firstChild;
    el.innerHTML = items.map(function (b) { return b.html; }).join('');
    var h = el.scrollHeight;
    host.removeChild(wrap);
    return h;
  }

  function paginate(blocks) {
    var host = measureHost();
    var pages = [], cur = null, curEl = null;
    function newPage() {
      cur = { items: [] };
      pages.push(cur);
      var wrap = document.createElement('div');
      wrap.innerHTML = '<div class="st-body"></div>';
      host.appendChild(wrap);
      curEl = wrap.firstChild;
    }
    blocks.forEach(function (b) {
      if (!cur) newPage();
      var prev = curEl.innerHTML;
      curEl.innerHTML = prev + b.html;
      if (curEl.scrollHeight > MAXH && cur.items.length) {
        curEl.innerHTML = prev;
        newPage();
        curEl.innerHTML = b.html;
        cur.items.push(b);
      } else {
        cur.items.push(b);
      }
    });
    /* 마지막 쪽이 거의 비면(서명만 남는 경우) 앞 쪽 블록을 끌어내려 함께 둔다 */
    while (pages.length > 1) {
      var last = pages[pages.length - 1], prevP = pages[pages.length - 2];
      if (!last.items.length) { pages.pop(); continue; }
      if (prevP.items.length < 2) break;
      if (heightOf(last.items, host) > MAXH * 0.38) break;
      last.items.unshift(prevP.items.pop());
    }
    host.innerHTML = '';
    return pages.map(function (p) {
      return { html: p.items.map(function (b) { return b.html; }).join('') };
    });
  }

  function renderStructured() {
    var s = ensure(), d = doc();
    if (SWEEP) { var sw = sweepStruct(s, d); s = sw.s; d = sw.d; }
    var preview = $('#previewPane');
    preview.innerHTML = '';
    var pages = paginate(buildBlocks(s, d));
    /* 증빙 별지 — 1장 = 1쪽 */
    var evPages = [];
    d.evidences.forEach(function (ev, i) {
      var label = evLabel(i);
      var head = '<div class="ev-page-hdr">'
        + '<div><span class="ev-badge">' + esc(label) + '</span><b contenteditable="true" data-st="evtitle:' + i + '" title="눌러서 바로 고치세요">' + esc(ev.title || '첨부서류') + '</b></div>'
        + '<div class="st-evp" contenteditable="true" data-st="evpurpose:' + i + '" title="눌러서 바로 고치세요">입증 취지: ' + esc(ev.purpose || '') + '</div>'
        + '</div>';
      var body = '';
      if (ev.imageDataUrl) body = '<img class="ev-single-img" src="' + ev.imageDataUrl + '" alt="' + esc(ev.title || '증빙') + '" />';
      else if (ev.textContent) body = '<div class="st-evtext">' + nl2br(ev.textContent) + '</div>';
      evPages.push(head + body);
    });
    var total = pages.length + evPages.length;
    pages.forEach(function (p, i) {
      var div = document.createElement('div');
      div.className = 'a4-page';
      div.innerHTML = p.html + '<div class="page-num-foot">- ' + (i + 1) + ' / ' + total + ' -' + '</div>';
      preview.appendChild(div);
    });
    evPages.forEach(function (html, i) {
      var div = document.createElement('div');
      div.className = 'a4-page';
      div.innerHTML = html + '<div class="page-num-foot">- ' + (pages.length + i + 1) + ' / ' + total + ' -</div>';
      preview.appendChild(div);
    });
  }

  /* 기존 렌더러를 감싼다 (정밀 모드면 새 렌더러) */
  var legacyRender = window.renderPreviewPages;
  /* 안내문 굵은 글씨 — 고른 서류 종류의 실제 칸 이름으로 맞춘다(소명이유서에 '고소취지'가 나오지 않게) */
  function headWord(h) {
    var w = String(h || '').replace(/^d+.s*/, '').replace(/s*(.*)s*$/, '').trim();
    var parts = w.split(' ');
    return parts.every(function (x) { return x.length === 1; }) ? parts.join('') : w;
  }
  function updHint() {
    var el = document.getElementById('ktsHintParts'); if (!el) return;
    var t = T(), ty = appState.currentType;
    el.textContent = headWord(t.partyHeading).replace(/표시$/, '표') + '·' + headWord(t.purposeHeading) + '·' + headWord(t.factsHeading)
      + ((ty === 'complaint' || ty === 'demand') ? ' ①~⑥ 6단' : '') + '·입증방법 표';
  }
  window.renderPreviewPages = function () {
    try { updHint(); } catch (e) {}
    try {
      var s = ensure();
      if (s && s.on !== false) { renderStructured(); return; }
    } catch (e) { console.warn('[KTS] 정밀 렌더 실패', e); }
    if (legacyRender) legacyRender();
  };
  /* 전역 이름도 바꿔 둔다 (다른 스크립트가 이름으로 부를 때) */
  try { renderPreviewPages = window.renderPreviewPages; } catch (e) {}

  /* ---------- 편집 이벤트 ---------- */
  document.addEventListener('input', function (e) {
    var el = e.target; if (!el || !el.getAttribute) return;
    var path = el.getAttribute('data-st');
    if (!path) return;
    if (el.closest && el.closest('#previewPane')) return;   /* 미리보기 안쪽은 blur 에서 반영 */
    if (/^ev(title|purpose):/.test(path)) return;
    setPath(path, el.value);
    scheduleRender();
  });
  document.addEventListener('change', function (e) {
    var el = e.target; if (!el || !el.getAttribute) return;
    var path = el.getAttribute('data-st');
    if (path && !/^ev(title|purpose):/.test(path)) { setPath(path, el.value); scheduleRender(); }
    if (el.id === 'evFileInput' || el.id === 'ktsFiles') setTimeout(function () { renderEditor(); }, 2700);
  });
  document.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest) return;
    var add = t.closest('[data-stadd]');
    if (add) {
      var s = ensure(), what = add.getAttribute('data-stadd');
      if (what === 'party:C') s.complainants.push(blankField());
      else if (what === 'party:A') s.accused.push(blankField());
      else if (what === 'fact') s.facts.push({ label: '', title: '', body: '' });
      else if (what === 'reason') s.reasons.push({ title: '', body: '' });
      saveState(); renderEditor(); renderPreviewPages(); return;
    }
    var del = t.closest('[data-stdel]');
    if (del) {
      var key = del.getAttribute('data-stdel').split(':'), s2 = ensure();
      if (key[0] === 'party') { (key[1] === 'C' ? s2.complainants : s2.accused).splice(+key[2], 1); if (!(key[1] === 'C' ? s2.complainants : s2.accused).length) (key[1] === 'C' ? s2.complainants : s2.accused).push(blankField()); }
      else if (key[0] === 'fact') s2.facts.splice(+key[1], 1);
      else if (key[0] === 'reason') s2.reasons.splice(+key[1], 1);
      saveState(); renderEditor(); renderPreviewPages(); return;
    }
    var mv = t.closest('[data-stmv]');
    if (mv) {
      var k = mv.getAttribute('data-stmv').split(':'), arr = (k[0] === 'fact' ? ensure().facts : ensure().reasons);
      var i = +k[1], j = i + (+k[2]);
      if (j >= 0 && j < arr.length) { var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp; }
      saveState(); renderEditor(); renderPreviewPages(); return;
    }
  });

  /* 미리보기 글자 눌러 고치기 */
  $('#previewPane').addEventListener('blur', function (e) {
    var el = e.target; if (!el || !el.getAttribute) return;
    var path = el.getAttribute('data-st'); if (!path) return;
    var txt = (el.innerText || '').replace(/\u00a0/g, ' ').replace(/\s+$/, '');
    if (/^ev(title|purpose):/.test(path)) {
      var p = path.split(':'), i = +p[1], ev = doc().evidences[i];
      if (ev) { if (p[0] === 'evtitle') ev.title = txt; else ev.purpose = txt.replace(/^입증 취지:\s*/, ''); saveState(); }
      return;
    }
    if (/^party:/.test(path)) {
      var q = path.split(':');
      setPath(path, txt.replace(/^\[.*?\]$/, ''));
    } else {
      setPath(path, txt);
    }
    saveState(); renderEditor();
    toast('고친 내용을 반영했습니다');
  }, true);

  /* 436 — 빈칸 슬롯: 누르면 빈칸 글자가 통째로 선택돼 바로 덮어쓰고, 채우면 표시가 사라진다 */
  $('#previewPane').addEventListener('click', function (e) {
    var sl = e.target && e.target.closest && e.target.closest('.st-slot');
    if (!sl || !/^(_{2,}|\[.*\])$/.test((sl.textContent || '').trim())) return;
    try { var rg = document.createRange(); rg.selectNodeContents(sl); var se = window.getSelection(); se.removeAllRanges(); se.addRange(rg); } catch (er) {}
  });
  $('#previewPane').addEventListener('input', function () {
    Array.prototype.forEach.call(document.querySelectorAll('#previewPane .st-slot'), function (sl) {
      if (!BLANK_RE.test(sl.textContent || '')) { sl.classList.remove('st-slot', 'st-blank'); sl.classList.add('st-filled'); }
    });
  });
  if (typeof window.exportProjectJson === 'function') {
    window.exportProjectJson = function () {   /* 436 — 저장(JSON)도 빈칸 정리본으로 */
      var data = sweepState(appState);
      var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = '문서자동작성기_' + (tpl().label || '').replace(/\s|\//g, '') + '_' + ymd() + '.json';
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    };
    try { exportProjectJson = window.exportProjectJson; } catch (e) {}
  }

  var _r = null;
  function scheduleRender() {
    if (_r) clearTimeout(_r);
    _r = setTimeout(function () { _r = null; legacySafeRender(); }, 260);
  }
  function legacySafeRender() {
    try { renderStructured(); } catch (e) { console.warn(e); }
  }

  /* ---------- AI: 증빙만으로 자동 작성 ---------- */
  /* 424 — autooneclick.com(GitHub Pages)은 /api/* 가 405 → 콘솔 에러. 거기서는 pages.dev 를 먼저 부른다 */
  var API_BASES = /pages\.dev$|^localhost$|^127\./.test(location.hostname)
    ? ['/api/legal', 'https://oneclick-4ex.pages.dev/api/legal']
    : ['https://oneclick-4ex.pages.dev/api/legal', '/api/legal'];

  function resizeDataUrl(dataUrl, maxpx) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () {
        var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
        var sc = Math.min(1, maxpx / Math.max(w, h));
        if (sc >= 1 && dataUrl.length < 400000) { resolve({ mimeType: 'image/jpeg', data: dataUrl.split(',')[1] || '' }); return; }
        var c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(w * sc)); c.height = Math.max(1, Math.round(h * sc));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        var out = c.toDataURL('image/jpeg', 0.82);
        resolve({ mimeType: 'image/jpeg', data: out.split(',')[1] || '' });
      };
      img.onerror = function () { resolve({ mimeType: 'image/jpeg', data: (dataUrl || '').split(',')[1] || '' }); };
      img.src = dataUrl;
    });
  }

  function callLegal(payload) {
    var last = null;
    function tryBase(i) {
      if (i >= API_BASES.length) return Promise.reject(last || { code: 'server_unreachable' });
      var ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
      var timer = ctl ? setTimeout(function () { ctl.abort(); }, 170000) : null;
      return fetch(API_BASES[i], {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload), signal: ctl ? ctl.signal : undefined
      }).then(function (r) {
        if (timer) clearTimeout(timer);
        return r.text().then(function (t) {
          var j = null; try { j = JSON.parse(t); } catch (e) {}
          if (r.ok && j && j.ok) return j;
          var err = { code: (j && j.code) || ('http_' + r.status), status: r.status, message: (j && j.message) || '' };
          throw err;
        });
      }).catch(function (e) {
        if (timer) clearTimeout(timer);
        if (e && (e.code === 'http_404' || e.code === 'http_405' || e.code === 'no_server_key' || e.code === 'server_unreachable' || e.name === 'TypeError' || e.name === 'AbortError')) {
          last = e; if (i + 1 < API_BASES.length) return tryBase(i + 1);
        }
        throw e;
      });
    }
    return tryBase(0);
  }

  function applyAiDoc(j) {
    var s = ensure(), d = doc();
    if (!j) return;
    if (j.charge) s.charge = j.charge;
    if (j.recipient) s.recipient = j.recipient;
    if (j.purpose) s.purpose = j.purpose;
    if (Array.isArray(j.complainants) && j.complainants.length) s.complainants = j.complainants.map(function (p) { return { name: p.name || '', rrn: p.rrn || '', account: p.account || '', address: p.address || '', contact: p.contact || '' }; });
    if (Array.isArray(j.accused) && j.accused.length) s.accused = j.accused.map(function (p) { return { name: p.name || '', rrn: p.rrn || '', account: p.account || '', address: p.address || '', contact: p.contact || '', dept: p.dept || '' }; });
    /* 446 — 소제목은 양식 고정 목록에서만. AI가 붙인 제목·입력 문장은 본문으로만 */
    var t446 = T();
    if (Array.isArray(j.facts) && j.facts.length) s.facts = fixedItems(j.facts, t446.factsDefault);
    if (Array.isArray(j.reasons) && j.reasons.length) s.reasons = fixedItems(j.reasons, t446.reasonsDefault);
    s.v446 = 1;
    if (Array.isArray(j.notes)) s.notes = j.notes.filter(Boolean).map(String);
    if (Array.isArray(j.evidence)) {
      j.evidence.forEach(function (ev) {
        var idx = (typeof ev.fileIndex === 'number') ? ev.fileIndex : null;
        if (idx != null && d.evidences[idx]) {
          if (ev.title) d.evidences[idx].title = ev.title;
          if (ev.no) d.evidences[idx].no = ev.no;
          if (ev.purpose) d.evidences[idx].purpose = ev.purpose;
          if (ev.kind) d.evidences[idx].kind = ev.kind;
        }
      });
      if (window.KTS_CRIME) KTS_CRIME.renumber(d);   /* 455 — 증거번호 건너뜀·중복은 1부터 다시(본문 인용도 함께) */
    }
    d.docDate = today();
    s.on = true;
    saveState();
    renderEditor();
    renderPreviewPages();
  }

  var aiBusy = false;
  function autoDraft() {
    if (aiBusy) { toast('이미 증빙을 읽고 있습니다 — 잠시만 기다려 주세요'); return; }
    var d = doc();
    var memo = ($('#ktsCase') && $('#ktsCase').value || '').trim();
    var src = d.evidences.filter(function (ev) { return ev.imageDataUrl; });
    if (!src.length) { toast('먼저 증빙 사진·PDF를 넣어 주세요 (증빙 사진·PDF 넣기)'); return; }
    if (src.length > 8) src = src.slice(0, 8);
    aiBusy = true;
    var btn = $('#ktsGo'), lbl = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = 'AI가 증빙을 읽는 중…'; }
    var badge = $('#ktsState'); if (badge) badge.textContent = 'AI가 증빙을 읽고 있습니다…';
    toast('증빙 ' + src.length + '장을 읽고 있습니다 — 보통 30~60초 걸립니다');

    Promise.all(src.map(function (ev) { return resizeDataUrl(ev.imageDataUrl, 1400); }))
      .then(function (files) {
        var s455 = ensure(); return callLegal({ docType: appState.currentType, memo: memo, files: files, crime: window.KTS_CRIME ? KTS_CRIME.crimeOf(s455) : '', style: s455.style || 'legal', related: s455.related || '' });
      })
      .then(function (res) {
        window.__KTS_LEGAL_GUARD = res.guard || null; /* 424 — 검수용: 서버가 지운 판례번호 수 */
        applyAiDoc(res.doc);
        var n = (res.doc.facts || []).length, e = (res.doc.evidence || []).length;
        toast('서류를 세웠습니다 — 항목 ' + n + '개 · 증빙 ' + e + '건 (AI ' + res.model + ')');
        if (badge) badge.textContent = 'AI ' + res.model + ' 로 작성';
        if (typeof openPv === 'function') { try { openPv(); } catch (e2) {} }
        else if ($('#ktsPvBtn')) $('#ktsPvBtn').click();
      })
      .catch(function (err) {
        var code = (err && err.code) || 'fail';
        var msg = code === 'no_server_key' ? 'AI 열쇠가 아직 서버에 없습니다 — 수동으로 적은 뒤 저장해 주세요'
          : code === 'no_files' ? '증빙 사진을 먼저 넣어 주세요'
            : code === 'too_large' ? '증빙이 너무 많습니다 — 8장 이하로 나눠 주세요'
              : code === 'upstream_error' ? 'AI가 서류를 쓰지 못했습니다 — 다시 한 번 눌러 주세요'
                : 'AI 연결이 안 됐습니다 — 잠시 뒤 다시 해 주세요';
        toast(msg);
        if (badge) badge.textContent = 'AI 연결 실패';
      })
      .then(function () {
        aiBusy = false;
        if (btn) { btn.disabled = false; btn.textContent = lbl || '한 방에 만들기'; }
      });
  }

  /* PDF 인쇄: 남는 종이에 어두운 바탕·안내문이 찍히지 않게 인쇄 직전에만 흰 바탕으로 */
  document.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest || !t.closest('#ktsPdf')) return;
    try {
      document.documentElement.style.setProperty('background', '#ffffff', 'important');
      document.body.style.setProperty('background', '#ffffff', 'important');
      var pane = document.getElementById('previewPane');
      if (pane) pane.style.setProperty('background', '#ffffff', 'important');
      var ts = document.getElementById('ktsToast');
      if (ts) ts.style.setProperty('display', 'none', 'important');
    } catch (x) {}
    setTimeout(function () {
      try {
        document.documentElement.style.removeProperty('background');
        document.body.style.removeProperty('background');
        var pane2 = document.getElementById('previewPane');
        if (pane2) pane2.style.removeProperty('background');
        var ts2 = document.getElementById('ktsToast');
        if (ts2) ts2.style.removeProperty('display');
      } catch (x) {}
    }, 3500);
  }, true);

  /* '한 방에 만들기'는 정밀 모드에서 증빙 판독으로 돌린다 */
  document.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest) return;
    if (t.closest('#ktsGo')) {
      e.preventDefault(); e.stopImmediatePropagation();
      autoDraft();
      return;
    }
    if (t.closest('#ktsAiBtn')) { e.preventDefault(); autoDraft(); }
  }, true);

  /* ---------- 저장: 워드(.docx) ---------- */
  var CRC = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8) { var c = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zipStore(files) {
    var parts = [], central = [], off = 0, enc = new TextEncoder();
    files.forEach(function (f) {
      var name = enc.encode(f.name), data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
      var crc = crc32(data), lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0, true);
      lh.setUint16(8, 0, true); lh.setUint16(10, 0, true); lh.setUint16(12, 0x21, true);
      lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true);
      lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
      parts.push(new Uint8Array(lh.buffer), name, data);
      var ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true);
      ch.setUint16(8, 0, true); ch.setUint16(10, 0, true); ch.setUint16(12, 0, true); ch.setUint16(14, 0x21, true);
      ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true);
      ch.setUint16(28, name.length, true); ch.setUint16(30, 0, true); ch.setUint16(32, 0, true);
      ch.setUint16(34, 0, true); ch.setUint16(36, 0, true); ch.setUint32(38, 0, true); ch.setUint32(42, off, true);
      central.push(new Uint8Array(ch.buffer), name);
      off += 30 + name.length + data.length;
    });
    var csize = central.reduce(function (a, b) { return a + b.length; }, 0);
    var eocd = new DataView(new ArrayBuffer(22));
    eocd.setUint32(0, 0x06054b50, true); eocd.setUint16(8, files.length, true); eocd.setUint16(10, files.length, true);
    eocd.setUint32(12, csize, true); eocd.setUint32(16, off, true);
    return new Blob(parts.concat(central, [new Uint8Array(eocd.buffer)]), { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }

  function wx(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function wP(text, o) {
    o = o || {};
    var runs = String(text == null ? '' : text).split('\n').map(function (ln, i) {
      return (i ? '<w:r><w:br/></w:r>' : '') + '<w:r><w:rPr>' + (o.bold ? '<w:b/>' : '') + (o.color ? '<w:color w:val="' + o.color + '"/>' : '')
        + '<w:sz w:val="' + (o.sz || 20) + '"/></w:rPr><w:t xml:space="preserve">' + wx(ln) + '</w:t></w:r>';
    }).join('');
    return '<w:p><w:pPr>' + (o.align ? '<w:jc w:val="' + o.align + '"/>' : '')
      + '<w:spacing w:before="' + (o.before == null ? 0 : o.before) + '" w:after="' + (o.after == null ? 80 : o.after) + '"/>'
      + '<w:ind w:left="' + (o.indent || 0) + '" w:hanging="0"/>'
      + '</w:pPr>' + runs + '</w:p>';
  }
  function wCell(content, o) {
    o = o || {};
    return '<w:tc><w:tcPr><w:tcW w:w="' + (o.w || 2000) + '" w:type="dxa"/>'
      + (o.shade ? '<w:shd w:val="clear" w:color="auto" w:fill="' + o.shade + '"/>' : '')
      + '<w:vAlign w:val="center"/></w:tcPr>' + content + '</w:tc>';
  }
  function wTable(rows, widths) {
    var grid = '<w:tblGrid>' + widths.map(function (w) { return '<w:gridCol w:w="' + w + '"/>'; }).join('') + '</w:tblGrid>';
    var body = rows.map(function (r) { return '<w:tr>' + r + '</w:tr>'; }).join('');
    return '<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders>'
      + '<w:top w:val="single" w:sz="4" w:color="888888"/><w:left w:val="single" w:sz="4" w:color="888888"/>'
      + '<w:bottom w:val="single" w:sz="4" w:color="888888"/><w:right w:val="single" w:sz="4" w:color="888888"/>'
      + '<w:insideH w:val="single" w:sz="4" w:color="888888"/><w:insideV w:val="single" w:sz="4" w:color="888888"/>'
      + '</w:tblBorders></w:tblPr>' + grid + body + '</w:tbl>';
  }
  function dataUrlToBytes(u) {
    var b = atob((u || '').split(',')[1] || '');
    var arr = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) arr[i] = b.charCodeAt(i);
    return arr;
  }
  function imgSize(src) {
    return new Promise(function (res) {
      var im = new Image();
      im.onload = function () { res({ w: im.naturalWidth || 600, h: im.naturalHeight || 800 }); };
      im.onerror = function () { res({ w: 600, h: 800 }); };
      im.src = src;
    });
  }

  function partyDocxCell(p, group) {
    return fieldsOf(group).map(function (f) {
      if (f.k !== 'name' && !p[f.k]) return '';   /* 436 r3 — 빈 줄은 콜론만 남기지 않고 뺀다 */
      return wP(f.l + ' : ' + (p[f.k] || ''), { sz: 19, after: 0 });
    }).join('');
  }
  function buildDocx(s, d) {
    var t = T();
    var rels = [];      // {id, target}
    var media = [];     // {name, bytes, mime}
    var ridN = 10;
    var body = '';

    body += wP(s.title || tpl().title, { align: 'center', bold: true, sz: 40, after: 120 });
    if (chargeText(s)) body += wP(chargeText(s), { align: t.chargeAsSubject ? 'left' : 'center', bold: !!t.chargeAsSubject, sz: 20, after: 200 });

    body += wP(t.partyHeading, { bold: true, sz: 22, after: 60 });
    var partyRows = [];
    partyGroups(s).forEach(function (G) {   /* 445 — 내용증명은 수신인 먼저 */
      G.list.forEach(function (p, i) {
        var cell = partyDocxCell(p, G.g === 'A' ? 'D' : 'C');
        partyRows.push(wCell(wP(G.label + ' ' + (i + 1) + G.role, { bold: true, sz: 19, align: 'center', after: 0 }), { w: 2200, shade: 'F1F5F9' }) + wCell(cell, { w: 7000 }));
      });
    });
    body += wTable(partyRows, [2200, 7000]);
    body += wP('', { after: 60 });

    body += wP(t.purposeHeading, { bold: true, sz: 22, after: 60 });
    body += wP(s.purpose || '', { sz: 20, after: 120 });

    body += wP(t.factsHeading, { bold: true, sz: 22, after: 60 });
    s.facts.forEach(function (f) {
      var head = (f.label ? f.label + '. ' + one(f.title) : (f.title || ''));
      body += wP(head, { bold: true, sz: 20, after: 20 });
      body += wP(f.body || '', { sz: 20, after: 100 });
    });

    if (s.reasons.length && t.reasonSections) {
      s.reasons.forEach(function (r, i) {
        body += wP(reasonHead(i, r), { bold: true, sz: 22, after: 60 });
        body += wP(r.body || '', { sz: 20, after: 120 });
      });
    } else if (s.reasons.length) {
      body += wP(t.reasonsHeading, { bold: true, sz: 22, after: 60 });
      s.reasons.forEach(function (r, i) {
        body += wP((i + 1) + ') ' + (r.title || ''), { bold: true, sz: 20, after: 20 });
        body += wP(r.body || '', { sz: 20, after: 100 });
      });
    }

    if (d.evidences.length) {
      body += wP(t.evHeading, { bold: true, sz: 22, after: 60 });
      var evRows = [wCell(wP('증 호 증', { bold: true, sz: 19, color: 'FFFFFF', align: 'center', after: 0 }), { w: 2000, shade: '1E3A8A' })
        + wCell(wP('서 류 명', { bold: true, sz: 19, color: 'FFFFFF', align: 'center', after: 0 }), { w: 2800, shade: '1E3A8A' })
        + wCell(wP('주요 입증 취지', { bold: true, sz: 19, color: 'FFFFFF', align: 'center', after: 0 }), { w: 4400, shade: '1E3A8A' })];
      d.evidences.forEach(function (ev, i) {
        evRows.push(wCell(wP(evLabel(i), { sz: 18, align: 'center', after: 0 }), { w: 2000 })
          + wCell(wP(ev.title || '', { sz: 18, after: 0 }), { w: 2800 })
          + wCell(wP(ev.purpose || '', { sz: 18, after: 0 }), { w: 4400 }));
      });
      body += wTable(evRows, [2000, 2800, 4400]);
      body += wP('', { after: 60 });
    }

    if (t.oath) body += wP(t.oath, { sz: 20, after: 160 });
    body += wP(signDate(d), { align: 'right', sz: 20, after: 40 });
    var names = s.complainants.filter(function (p) { return p.name; }).map(function (p) { return p.name + '  (인)'; }).join('   ');
    var signLabel = signLabelOf();
    body += wP(signLabel + '   ' + (names || '                    (인)'), { align: 'right', sz: 20, after: 200 });
    if (!t.noBottomRecipient) body += wP(s.recipient || '', { align: 'center', bold: true, sz: 24, after: 200 });   /* 436 — 미기재면 ○○ 기본 문구를 넣지 않는다 */

    /* 증빙 별지 — 이미지 삽입 */
    var jobs = d.evidences.map(function (ev, i) {
      if (!ev.imageDataUrl) return Promise.resolve('');
      return imgSize(ev.imageDataUrl).then(function (sz) {
        var maxW = 6000000; // 16.6cm in EMU
        var maxH = 8200000;
        var cx = maxW, cy = Math.round(maxW * sz.h / sz.w);
        if (cy > maxH) { cy = maxH; cx = Math.round(maxH * sz.w / sz.h); }
        var name = 'image' + (i + 1) + '.jpg';
        media.push({ name: name, bytes: dataUrlToBytes(ev.imageDataUrl) });
        var rid = 'rId' + (ridN++);
        rels.push({ id: rid, target: 'media/' + name });
        return '<w:p><w:pPr><w:pStyle w:val="Normal"/><w:pageBreakBefore/><w:jc w:val="left"/><w:spacing w:after="60"/></w:pPr>'
          + '<w:r><w:rPr><w:b/><w:sz w:val="18"/></w:rPr><w:t xml:space="preserve">' + wx(evLabel(i)) + '  ' + wx(ev.title || '') + '</w:t></w:r></w:p>'
          + wP('입증 취지 : ' + (ev.purpose || ''), { sz: 17, after: 80 })
          + '<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:after="0"/></w:pPr><w:r><w:drawing>'
          + '<wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + cx + '" cy="' + cy + '"/>'
          + '<wp:docPr id="' + (100 + i) + '" name="Picture ' + (i + 1) + '"/>'
          + '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">'
          + '<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">'
          + '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">'
          + '<pic:nvPicPr><pic:cNvPr id="' + (100 + i) + '" name="' + name + '"/><pic:cNvPicPr/></pic:nvPicPr>'
          + '<pic:blipFill><a:blip r:embed="' + rid + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>'
          + '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm>'
          + '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>'
          + '</a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
      });
    });

    return Promise.all(jobs).then(function (imgs) {
      body += imgs.join('');
      var sect = '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>'
        + '<w:pgMar w:top="1417" w:right="1417" w:bottom="1417" w:left="1417" w:header="720" w:footer="720" w:gutter="0"/>'
        + '</w:sectPr>';
      var documentXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        + '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" '
        + 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" '
        + 'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">'
        + '<w:body>' + body + sect + '</w:body></w:document>';

      var contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        + '<Default Extension="xml" ContentType="application/xml"/>'
        + '<Default Extension="jpg" ContentType="image/jpeg"/>'
        + '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
        + '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>'
        + '</Types>';

      var rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'
        + '</Relationships>';

      var docRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        + '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
        + rels.map(function (r) { return '<Relationship Id="' + r.id + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="' + r.target + '"/>'; }).join('')
        + '</Relationships>';

      var styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        + '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
        + '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Malgun Gothic" w:eastAsia="맑은 고딕" w:hAnsi="Malgun Gothic"/><w:sz w:val="20"/></w:rPr></w:rPrDefault>'
        + '<w:pPrDefault><w:pPr><w:spacing w:after="80" w:line="288" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>'
        + '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>'
        + '</w:styles>';

      var files = [
        { name: '[Content_Types].xml', data: contentTypes },
        { name: '_rels/.rels', data: rootRels },
        { name: 'word/document.xml', data: documentXml },
        { name: 'word/_rels/document.xml.rels', data: docRels },
        { name: 'word/styles.xml', data: styles }
      ];
      media.forEach(function (m) { files.push({ name: 'word/media/' + m.name, data: m.bytes }); });
      return zipStore(files);
    });
  }

  function saveDocx() {
    var sw = sweepStruct(ensure(), doc()), s = sw.s, d = sw.d;   /* 436 — 빈칸 정리본으로 */
    toast('워드(.docx) 파일을 만드는 중…');
    buildDocx(s, d).then(function (blob) {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = '문서자동작성기_' + (tpl().label || '법률서류').replace(/\s|\//g, '') + '_' + ymd() + '.docx';
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
      toast('워드(.docx)로 저장했습니다 — 한글·워드에서 열어 고칠 수 있습니다');
    }).catch(function (e) {
      console.warn(e);
      toast('워드 저장이 막혔습니다 — PDF 저장을 써 주세요');
    });
  }

  /* ---------- 저장 버튼 연결 ---------- */
  function addDocxButton() {
    var bt = $('#ktsPv .bt'); if (!bt || $('#ktsDocx')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'ktsDocx'; b.textContent = '워드(.docx) 저장';
    var hwp = $('#ktsHwp');
    if (hwp && hwp.parentNode) hwp.parentNode.insertBefore(b, hwp); else bt.appendChild(b);
    b.addEventListener('click', function () { saveDocx(); });
  }

  /* ---------- 한글(hwpx) 정밀 본문 ---------- */
  window.__ktsStructSection = function (prefix, d0) {
    var sw = sweepStruct(ensure(), d0), s = sw.s, hp = window.__ktsHw;   /* 436 — 빈칸 정리본으로 */
    d0 = sw.d;
    if (!hp) return null;
    var t = T(), out = prefix;
    out += hp.para(s.title || tpl().title, 1, 1);
    out += hp.para('', 2, 2);
    if (chargeText(s)) out += hp.para(chargeText(s), 2, 2);
    out += hp.para(t.partyHeading, 1, 2);
    function hwC() {
      s.complainants.forEach(function (p, i) {
        out += hp.para(t.pLabel + ' ' + (i + 1) + ' : ' + (p.name || '') + (p.rrn ? '  (' + p.rrn + ')' : ''), 2, 2);
        var l2 = [p.address ? '주소 : ' + p.address : '', p.contact ? '연락처 : ' + p.contact : '', p.account ? '계좌 : ' + p.account : ''].filter(Boolean).join('   ');
        if (l2) out += hp.para('   ' + l2, 2, 2);
      });
    }
    if (!t.recvFirst) hwC();   /* 445 — 내용증명은 수신인 먼저 */
    s.accused.forEach(function (p, i) {
      if (t.dFields) {
        out += hp.para(t.dLabel + ' ' + (i + 1) + ' : ' + (p.name || '') + (p.dept ? '  (' + p.dept + ')' : ''), 2, 2);
        var l3 = [p.address ? '주소 : ' + p.address : '', p.contact ? '연락처 : ' + p.contact : ''].filter(Boolean).join('   ');
        if (l3) out += hp.para('   ' + l3, 2, 2);
        return;
      }
      out += hp.para(t.dLabel + ' ' + (i + 1) + ' : ' + (p.name || '') + (p.rrn ? '  (' + p.rrn + ')' : ''), 2, 2);
      var l4 = [p.address ? '주소 : ' + p.address : '', p.contact ? '연락처 : ' + p.contact : '', p.account ? '계좌 : ' + p.account : ''].filter(Boolean).join('   ');
      if (l4) out += hp.para('   ' + l4, 2, 2);
    });
    if (t.recvFirst) hwC();
    out += hp.para('', 2, 2);
    out += hp.para(t.purposeHeading, 1, 2);
    out += hp.para(s.purpose || '', 2, 2);
    out += hp.para('', 2, 2);
    out += hp.para(t.factsHeading, 1, 2);
    s.facts.forEach(function (f) {
      out += hp.para((f.label ? f.label + '. ' + one(f.title) : (f.title || '')), 1, 2);
      out += hp.para(f.body || '', 2, 2);
    });
    if (s.reasons.length && t.reasonSections) {
      s.reasons.forEach(function (r, i) { out += hp.para(reasonHead(i, r), 1, 2); out += hp.para(r.body || '', 2, 2); });
    } else if (s.reasons.length) {
      out += hp.para(t.reasonsHeading, 1, 2);
      s.reasons.forEach(function (r, i) { out += hp.para((i + 1) + ') ' + (r.title || ''), 1, 2); out += hp.para(r.body || '', 2, 2); });
    }
    if (d0.evidences.length) {
      out += hp.para(t.evHeading, 1, 2);
      d0.evidences.forEach(function (ev, i) { out += hp.para(evLabel(i) + '  ' + (ev.title || '') + ' — ' + (ev.purpose || ''), 2, 2); });
    }
    out += hp.para('', 2, 2);
    if (t.oath) { out += hp.para(t.oath, 2, 2); out += hp.para('', 2, 2); }
    out += hp.para(signDate(d0), 2, 2);
    var names = s.complainants.filter(function (p) { return p.name; }).map(function (p) { return p.name + ' (인)'; }).join('  ');
    out += hp.para(signLabelOf() + ' : ' + names, 2, 2);
    if (!t.noBottomRecipient) out += hp.para(s.recipient || '', 2, 2);
    return out + '</hs:sec>';
  };

  /* ---------- 시작 ---------- */
  /* 업로드 사진을 1600px·JPEG 로 줄여 저장 용량과 전송량을 줄인다 */
  function compressEvidence() {
    var d = doc(), jobs = [];
    d.evidences.forEach(function (ev) {
      if (ev.imageDataUrl && ev.imageDataUrl.length > 450000) {
        jobs.push(resizeDataUrl(ev.imageDataUrl, 1600).then(function (r) {
          ev.imageDataUrl = 'data:' + r.mimeType + ';base64,' + r.data;
        }));
      }
    });
    if (!jobs.length) return Promise.resolve();
    return Promise.all(jobs).then(function () {
      saveState(); renderEditor(); window.renderPreviewPages();
    });
  }
  var _hf = window.handleFiles;
  if (typeof _hf === 'function') {
    window.handleFiles = function (list) {
      return Promise.resolve(_hf(list)).then(function () { return compressEvidence(); });
    };
    try { handleFiles = window.handleFiles; } catch (e) {}
  }

  function boot() {
    var pane = $('#editorPane');
    if (pane && !$('#structCard')) {
      var card = document.createElement('div');
      card.className = 'card';
      card.id = 'structCard';
      card.innerHTML = '<div class="card-title"><span>당사자 · 항목별 본문 (AI가 증빙에서 채웁니다)</span>'
        + '<button type="button" class="small st-ai" id="ktsAiBtn">증빙 읽고 자동 작성</button></div>'
        + '<div id="structBody"></div>';
      /* 11장 P2 — [한 방에 만들기]가 긴 입력 카드 아래(폰 4,300px)로 밀리지 않게 그 뒤에 붙인다 */
      var one = $('#ktsOne');
      pane.insertBefore(card, one ? one.nextSibling : pane.firstChild);
    }
    addDocxButton();
    var dz = $('#dropzone');
    if (dz) dz.addEventListener('drop', function () { setTimeout(function () { renderEditor(); }, 2700); });
    ensure();
    renderEditor();
    try { window.renderPreviewPages(); } catch (e) { console.warn(e); }
    console.log('[KTS] 더양식 정밀 엔진(421) 준비됨');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else setTimeout(boot, 50);

  /* 문서 종류를 바꾸면 그 양식의 정밀 구조로 새로 세운다 */
  var sel = $('#docTypeSelect');
  if (sel) sel.addEventListener('change', function () {
    setTimeout(function () {
      var d = doc();
      if (!d.struct) d.struct = blankStruct(appState.currentType);
      renderEditor(); window.renderPreviewPages();
    }, 80);
  });

})();
