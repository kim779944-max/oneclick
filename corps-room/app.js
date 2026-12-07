/* KTS 원클릭 — AI 군단실 (corps-room)
   · 열쇠(제미나이 무료 키)는 이 브라우저에만 저장하고, 회의할 때만 구글로 보냅니다.
   · 열쇠가 없으면 1회 맛보기(예시)로 회의 한 판을 보여 줍니다.
   · 내부 구조·프롬프트는 화면에 내보내지 않습니다. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var LS = {
    theme: 'kts_corps_theme',
    key: 'kts_corps_key',
    demo: 'kts_corps_demo_used',
    store: 'kts_corps_store',
    face: 'kts_corps_face',
    bg: 'kts_corps_bg'
  };
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { } }

  /* ─────────────────────────── 왕국 실사 배경 5컷 ───────────────────────────
     · 기본은 bg/{테마}.jpg (1536×864 실사)
     · 대표님이 자기 사진으로 바꾸면 이 브라우저(localStorage)에만 저장 */
  var BG_SRC = {
    pharaoh: 'bg/pharaoh_w.jpg',
    hanbok: 'bg/hanbok_w.jpg',
    factory: 'bg/factory_w.jpg',
    village: 'bg/village_w.jpg',
    three: 'bg/three_w.jpg',
    chaebol: 'bg/chaebol_w.jpg',
    rome: 'bg/rome_w.jpg'
  };
  function bgMap() {
    try { var v = JSON.parse(lsGet(LS.bg) || '{}'); return (v && typeof v === 'object') ? v : {}; } catch (e) { return {}; }
  }
  function applyBg() {
    var st = $('#stage');
    if (!st) return;
    var m = bgMap(), src = m[state.theme] || BG_SRC[state.theme] || '';
    if (src) { st.style.backgroundImage = "url('" + src + "')"; st.classList.add('hasbg'); }
    else { st.style.backgroundImage = ''; st.classList.remove('hasbg'); }
  }

  /* ─────────────────────────── 테마 7종 (411) ───────────────────────────
     실사 배경은 테마마다 '대장(남자) 1 + 신하(여자) 4'가 각자 일하는 장면.
     삼국지만 예외로, 얼굴만 봐도 알아보는 실존 캐릭터(유비·제갈량·조운·관우·장비)로 맞춘다. */
  var THEMES = {
    pharaoh: {
      name: '파라오 왕국', board: '파라오 왕국 상황판',
      bossTitle: '파라오', greeting: '나일강이 범람해도 곡식은 창고에 있습니다. 오늘 무엇을 결정하시겠습니까, 파라오.',
      people: [
        { n: '파라오', r: '대표 · 최종 결정', line: '왕국의 모든 결정은 여기서', hat: 'nemes', robe: '#C9A227', robe2: '#8A6A12', skin: '#CF9159', beard: 'pharaoh', bg: ['#2A2440', '#0D1326'] },
        { n: '임호텝', r: '대신관 · 전략', line: '순서와 위험을 먼저 봅니다', hat: 'priest', robe: '#E6DDC4', robe2: '#B9AE90', skin: '#D9A06A', beard: 'short', bg: ['#2A2440', '#0D1326'] },
        { n: '세티', r: '서기관 · 자금', line: '나가는 돈과 들어올 돈을 셉니다', hat: 'scribe', robe: '#3E6FB0', robe2: '#2A4C7C', skin: '#D39A66', beard: '', bg: ['#2A2440', '#0D1326'] },
        { n: '람세스', r: '장군 · 영업', line: '상대의 진영을 먼저 읽습니다', hat: 'warhelm', robe: '#8E3B2E', robe2: '#5E241B', skin: '#C98B5E', beard: '', bg: ['#2A2440', '#0D1326'] },
        { n: '카', r: '장인 · 기술', line: '손이 가는 일을 줄입니다', hat: 'bandana', robe: '#7A6A4A', robe2: '#4E4229', skin: '#CE9460', beard: 'short', bg: ['#2A2440', '#0D1326'] }
      ]
    },
    hanbok: {
      name: '한복 임금', board: '조선 임금 상황판',
      bossTitle: '임금', greeting: '백성이 곧 나라입니다. 오늘 조정에 올릴 안건을 말씀하소서.',
      people: [
        { n: '임금', r: '대표 · 최종 결정', line: '조정의 모든 결정은 여기서', hat: 'ikseon', robe: '#B33A2B', robe2: '#7E2418', skin: '#E8C39E', beard: 'short', bg: ['#241A2E', '#0F1226'] },
        { n: '영의정', r: '영의정 · 전략', line: '정책의 순서와 여론을 봅니다', hat: 'gat', robe: '#26324F', robe2: '#17203A', skin: '#E5BE96', beard: 'long', bg: ['#241A2E', '#0F1226'] },
        { n: '호조판서', r: '호조판서 · 자금', line: '나라 살림의 셈을 맡습니다', hat: 'gat', robe: '#2E8B74', robe2: '#1E5F4F', skin: '#E2B991', beard: 'short', bg: ['#241A2E', '#0F1226'] },
        { n: '병조판서', r: '병조판서 · 영업', line: '군사와 대외를 맡습니다', hat: 'jeonrip', robe: '#4A3B2E', robe2: '#2E241B', skin: '#DDAE83', beard: 'short', bg: ['#241A2E', '#0F1226'] },
        { n: '공조판서', r: '공조판서 · 기술', line: '만들고 고치는 일을 맡습니다', hat: 'yugun', robe: '#6B4E35', robe2: '#453020', skin: '#E0B68C', beard: 'long', bg: ['#241A2E', '#0F1226'] }
      ]
    },
    factory: {
      name: 'AI 공장', board: 'AI 공장 상황판',
      bossTitle: '공장장', greeting: '라인은 멈추지 않습니다. 오늘 무엇을 찍어내면 됩니까, 공장장.',
      people: [
        { n: '공장장', r: '대표 · 최종 결정', line: '생산과 판매의 최종 결정', hat: 'hardhat', robe: '#2B3A4F', robe2: '#1B2637', skin: '#E3B58C', beard: 'short', bg: ['#0E2438', '#08131F'] },
        { n: '기획실장', r: '기획실장 · 전략', line: '무엇을 먼저 만들지 정합니다', hat: 'hardhat', robe: '#38BDF8', robe2: '#1E7FA8', skin: '#E7BE96', beard: '', bg: ['#0E2438', '#08131F'] },
        { n: '원가팀장', r: '원가팀장 · 자금', line: '단가와 마진을 지킵니다', hat: 'hardhat', robe: '#FACC15', robe2: '#B08C08', skin: '#DFAF86', beard: 'short', bg: ['#0E2438', '#08131F'] },
        { n: '영업팀장', r: '영업팀장 · 영업', line: '납품처와 첫 결제를 뚫습니다', hat: 'hardhat', robe: '#FF6B00', robe2: '#B44C00', skin: '#E5B78D', beard: '', bg: ['#0E2438', '#08131F'] },
        { n: '연구소장', r: '연구소장 · 기술', line: '불량과 재작업을 줄입니다', hat: 'glasses', robe: '#E8EEF7', robe2: '#A9B7CC', skin: '#E9C4A0', beard: 'long', bg: ['#0E2438', '#08131F'] }
      ]
    },
    village: {
      name: '빌리지', board: '빌리지 상황판',
      bossTitle: '촌장', greeting: '마을 사람들이 다 모였구먼. 오늘 무슨 일부터 풀까, 촌장.',
      people: [
        { n: '촌장', r: '대표 · 최종 결정', line: '마을의 결정은 여기서', hat: 'straw', robe: '#6B7A4A', robe2: '#46532E', skin: '#E2B48A', beard: 'short', bg: ['#16261A', '#0A1610'] },
        { n: '촌로', r: '촌로 · 전략', line: '지난 일에서 답을 찾습니다', hat: 'straw', robe: '#5A5140', robe2: '#3A3428', skin: '#DDAE83', beard: 'long', bg: ['#16261A', '#0A1610'] },
        { n: '살림꾼', r: '살림꾼 · 자금', line: '곳간을 들여다봅니다', hat: 'scarf', robe: '#B0563A', robe2: '#7A3522', skin: '#E7BE96', beard: '', bg: ['#16261A', '#0A1610'] },
        { n: '상인', r: '상인 · 영업', line: '장터에서 값을 봅니다', hat: 'cap', robe: '#3E6FB0', robe2: '#274B7C', skin: '#DFAF86', beard: 'short', bg: ['#16261A', '#0A1610'] },
        { n: '대장장이', r: '대장장이 · 기술', line: '쇠를 두드려 고칩니다', hat: 'bandana', robe: '#4A3B2E', robe2: '#2E241B', skin: '#D9A06A', beard: 'long', bg: ['#16261A', '#0A1610'], apron: true }
      ]
    },
    three: {
      name: '삼국지', board: '삼국지 상황판',
      bossTitle: '유비', greeting: '천하를 도모하려면 사람이 먼저입니다. 오늘 무슨 일을 도모하시겠습니까, 주공.',
      people: [
        { n: '유비', r: '대표 · 최종 결정', line: '인의로 사람을 모읍니다', hat: 'liubei', robe: '#C9A227', robe2: '#8A6A12', skin: '#E7BE95', beard: 'short', bg: ['#2A1618', '#120E14'] },
        { n: '제갈량', r: '군사 · 전략', line: '셈이 서기 전엔 움직이지 않습니다', hat: 'zhuge', robe: '#E9E6DC', robe2: '#BDB8A8', skin: '#EBC7A2', beard: '', bg: ['#2A1618', '#120E14'] },
        { n: '조운', r: '군량 · 자금', line: '군량과 뒷수를 책임집니다', hat: 'warhelm', robe: '#8E97A8', robe2: '#5C6678', skin: '#E3B78C', beard: '', bg: ['#2A1618', '#120E14'] },
        { n: '관우', r: '대장군 · 영업', line: '한 번 약속하면 반드시 지킵니다', hat: 'guan', robe: '#2E7D4F', robe2: '#1B5232', skin: '#C97A5E', beard: 'long', bg: ['#2A1618', '#120E14'] },
        { n: '장비', r: '선봉 · 기술', line: '앞에서 부딪혀 길을 냅니다', hat: 'zhang', robe: '#2A2A33', robe2: '#16161C', skin: '#D8A276', beard: 'wild', bg: ['#2A1618', '#120E14'] }
      ]
    },
    chaebol: {
      name: '재벌 회장실', board: '회장실 상황판',
      bossTitle: '회장', greeting: '결재는 서두르지 않되, 미루지도 않습니다. 오늘 무엇을 정리할까요, 회장님.',
      people: [
        { n: '회장', r: '대표 · 최종 결정', line: '그룹의 모든 결재는 여기서', hat: 'exec', robe: '#26303F', robe2: '#151C26', skin: '#E3B58C', beard: 'short', bg: ['#131A26', '#0A0F18'] },
        { n: '비서실장', r: '비서실장 · 전략', line: '일정과 우선순위를 정리합니다', hat: 'hair', robe: '#1E2634', robe2: '#121822', skin: '#EBC7A2', beard: '', bg: ['#131A26', '#0A0F18'] },
        { n: '재무이사', r: '재무이사 · 자금', line: '숫자로만 말합니다', hat: 'hair', robe: '#2B3648', robe2: '#1A2230', skin: '#E7BE96', beard: '', bg: ['#131A26', '#0A0F18'] },
        { n: '영업본부장', r: '영업본부장 · 영업', line: '첫 계약을 끝까지 끌고 갑니다', hat: 'hair', robe: '#232D3C', robe2: '#141B26', skin: '#DFAF86', beard: '', bg: ['#131A26', '#0A0F18'] },
        { n: '전략기획', r: '전략기획 · 기술', line: '새 판을 그립니다', hat: 'hair', robe: '#303B4E', robe2: '#1C2431', skin: '#E9C4A0', beard: '', bg: ['#131A26', '#0A0F18'] }
      ]
    },
    rome: {
      name: '로마 제국', board: '로마 제국 상황판',
      bossTitle: '황제', greeting: '로마는 하루아침에 세워지지 않았습니다. 오늘 무엇을 명하시겠습니까, 황제.',
      people: [
        { n: '황제', r: '대표 · 최종 결정', line: '원로원의 결정은 여기서', hat: 'laurel', robe: '#6B2B3A', robe2: '#3E1622', skin: '#E3B58C', beard: 'short', bg: ['#241A1C', '#120E14'] },
        { n: '아우구스타', r: '원로원 · 전략', line: '법과 관례를 먼저 봅니다', hat: 'hair', robe: '#E6DDC4', robe2: '#B9AE90', skin: '#EBC7A2', beard: '', bg: ['#241A1C', '#120E14'] },
        { n: '쿠스토스', r: '재무관 · 자금', line: '금고와 세금을 셉니다', hat: 'hair', robe: '#8E3B2E', robe2: '#5E241B', skin: '#E7BE96', beard: '', bg: ['#241A1C', '#120E14'] },
        { n: '레가투스', r: '군단장 · 영업', line: '접경의 판을 읽습니다', hat: 'hair', robe: '#C9A227', robe2: '#8A6A12', skin: '#DFAF86', beard: '', bg: ['#241A1C', '#120E14'] },
        { n: '아르키텍투스', r: '건축관 · 기술', line: '만들고 고치는 일을 맡습니다', hat: 'hair', robe: '#3E6FB0', robe2: '#2A4C7C', skin: '#E9C4A0', beard: '', bg: ['#241A1C', '#120E14'] }
      ]
    }
  };
  var THEME_ORDER = ['pharaoh', 'hanbok', 'factory', 'village', 'three', 'chaebol', 'rome'];
  var ROLE_KEYS = ['strategy', 'money', 'sales', 'tech'];

  /* ─────────────────────────── 상태 ─────────────────────────── */
  var state = {
    theme: lsGet(LS.theme) || 'pharaoh',
    key: (lsGet(LS.key) || '').trim(),
    face: lsGet(LS.face) || '',
    demoUsed: lsGet(LS.demo) === '1',
    photos: [],
    running: false,
    meeting: null,
    preview: null,
    chat: { idx: -1, history: [] },
    store: []
  };
  if (!THEMES[state.theme]) state.theme = 'pharaoh';
  try { state.store = JSON.parse(lsGet(LS.store) || '[]') || []; } catch (e) { state.store = []; }

  var AVN = 0, AVATAR_CACHE = {};
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function stamp(d) {
    d = d ? new Date(d) : new Date();
    return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function uid() { return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function norm(t) { return String(t == null ? '' : t).replace(/\\n/g, '\n').replace(/\\"/g, '"').trim(); }
  function toast(msg) {
    var t = $('#toast'); if (!t) return;
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('on'); }, 2800);
  }

  /* ─────────────────────────── 아바타(SVG) ─────────────────────────── */
  function skinShade(hex) {
    try {
      var n = parseInt(hex.slice(1), 16);
      var r = Math.max(0, ((n >> 16) & 255) - 26), g = Math.max(0, ((n >> 8) & 255) - 26), b = Math.max(0, (n & 255) - 20);
      return 'rgb(' + r + ',' + g + ',' + b + ')';
    } catch (e) { return '#B07C4E'; }
  }
  function hatSVG(kind, p) {
    switch (kind) {
      case 'nemes': return ''
        + '<path d="M27 34C27 13 73 13 73 34l5 26-10-2-1-24c-4-8-30-8-34 0l-1 24-10 2z" fill="#D8B45A"/>'
        + '<path d="M29 38q21-8 42 0M29 45q21-8 42 0M29 52q21-8 42 0" stroke="#2F5AA0" stroke-width="2.4" fill="none" opacity=".85"/>'
        + '<path d="M35 34v20M65 34v20" stroke="#2F5AA0" stroke-width="1.6" opacity=".55"/>'
        + '<circle cx="50" cy="24" r="3" fill="#2F5AA0"/><path d="M50 27v4" stroke="#2F5AA0" stroke-width="1.8"/>'
        + '<path d="M28 36q22-9 44 0" stroke="#B8933F" stroke-width="2" fill="none"/>';
      case 'priest': return ''
        + '<path d="M33 33c0-13 34-13 34 0l3 9H30z" fill="#EFE9D8"/>'
        + '<path d="M30 36h40l2 5H28z" fill="#C9A227"/>'
        + '<path d="M37 32q13-6 26 0M36 26q14-7 28 0" stroke="#D5CBB2" stroke-width="1.6" fill="none"/>';
      case 'scribe': return ''
        + '<path d="M35 30q15-12 30 0v8H35z" fill="#E7E0CC"/>'
        + '<path d="M33 35h34v4H33z" fill="#2F5AA0"/>'
        + '<path d="M42 24h16v3H42z" fill="#D6CDB4"/>';
      case 'warhelm': return ''
        + '<path d="M28 34q22-21 44 0v6H28z" fill="#3E6FB0"/>'
        + '<path d="M50 9q8 8 0 16" stroke="#C9A227" stroke-width="3.4" fill="none"/>'
        + '<path d="M28 39v10l6 4V39zM72 39v10l-6 4V39z" fill="#2F5AA0"/>'
        + '<path d="M48.4 34v7h3.2v-7z" fill="#C9A227"/>'
        + '<path d="M28 33q22-6 44 0" stroke="#2F5AA0" stroke-width="2.2" fill="none"/>';
      case 'bandana': return ''
        + '<path d="M31 32q19-11 38 0v8q-19-8-38 0z" fill="#8C5A2B"/>'
        + '<path d="M69 33l8-4-4 10z" fill="#8C5A2B"/>'
        + '<path d="M34 34q16-5 32 0" stroke="#6E4520" stroke-width="1.6" fill="none"/>';
      case 'ikseon': return ''
        + '<path d="M40 30q10-15 20 0v6H40z" fill="#15161B"/>'
        + '<path d="M40 25l-14-5 11 11zM60 25l14-5-11 11z" fill="#15161B"/>'
        + '<path d="M46 22h8v6h-8z" fill="#C9A227"/>'
        + '<path d="M39 34h22v3H39z" fill="#25262C"/>';
      case 'gat': return ''
        + '<ellipse cx="50" cy="31" rx="28" ry="6.8" fill="#212228"/>'
        + '<path d="M42 31l1-21q7-4 14 0l1 21z" fill="#212228"/>'
        + '<path d="M43.5 12h13v3h-13z" fill="#3B3C44"/>'
        + '<path d="M28 30q22 6 44 0" stroke="#3B3C44" stroke-width="1.4" fill="none"/>';
      case 'jeonrip': return ''
        + '<ellipse cx="50" cy="31" rx="26" ry="5.6" fill="#2B2B31"/>'
        + '<path d="M37 31q13-20 26 0z" fill="#3C3C45"/>'
        + '<path d="M50 11v-5" stroke="#C0392B" stroke-width="3.4"/>'
        + '<circle cx="50" cy="5.6" r="2" fill="#C0392B"/>';
      case 'yugun': return ''
        + '<path d="M37 31q13-15 26 0v6H37z" fill="#1F2129"/>'
        + '<path d="M35 32h30v4H35z" fill="#3B3C44"/>';
      case 'hardhat': return ''
        + '<path d="M30 33q5-23 20-23t20 23z" fill="' + (p.brim === 'w' ? '#E8EEF7' : '#F5C518') + '"/>'
        + '<rect x="25" y="31" width="50" height="5.6" rx="2.8" fill="' + (p.brim === 'w' ? '#E8EEF7' : '#F5C518') + '"/>'
        + '<path d="M50 11v20" stroke="rgba(0,0,0,.18)" stroke-width="2.4"/>'
        + (p.brim === 'w' ? '<path d="M38 40h24" stroke="#B9C6D8" stroke-width="1.4"/>' : '');
      case 'glasses': return ''
        + '<path d="M31 32q19-9 38 0v6q-19-7-38 0z" fill="#E8EEF7"/>'
        + '<path d="M37.5 40h10v8h-10zM52.5 40h10v8h-10z" fill="none" stroke="#20242e" stroke-width="1.7"/>'
        + '<path d="M47.5 43h5" stroke="#20242e" stroke-width="1.5"/>'
        + '<path d="M37.5 40l-2-2M62.5 40l2-2" stroke="#20242e" stroke-width="1.4"/>';
      case 'straw': return ''
        + '<path d="M50 9L85 33q-35 10-70 0z" fill="#D9B36A"/>'
        + '<path d="M50 9L20 32q30 8 60 0z" fill="#C69C51"/>'
        + '<path d="M29 30q21 6 42 0M34 24q16 5 32 0" stroke="#A9823F" stroke-width="1.4" fill="none"/>';
      case 'scarf': return ''
        + '<path d="M32 31q18-13 36 0v8q-18-8-36 0z" fill="#B0563A"/>'
        + '<path d="M68 33l9 8-9 1z" fill="#8E3F2A"/>'
        + '<path d="M34 33q16-5 32 0" stroke="#8E3F2A" stroke-width="1.4" fill="none"/>';
      case 'cap': return ''
        + '<path d="M34 31q16-13 32 0v6H34z" fill="#3E6FB0"/>'
        + '<path d="M63 33h11v4H63z" fill="#2A4C7C"/>'
        + '<path d="M34 34h30" stroke="#2A4C7C" stroke-width="1.6"/>';
      case 'liubei': return ''
        + '<path d="M36 30q14-12 28 0l-2 8H38z" fill="#26262E"/>'
        + '<path d="M37 35q-5 10 0 15M63 35q5 10 0 15" stroke="#26262E" stroke-width="3.4" fill="none"/>'
        + '<path d="M45 23h10v5H45z" fill="#C9A227"/>'
        + '<path d="M36 33h28" stroke="#3A3A44" stroke-width="1.6"/>';
      case 'zhuge': return ''
        + '<path d="M33 31q17-17 34 0l-4 10q-13-7-26 0z" fill="#EDEAE0"/>'
        + '<path d="M32 35h36v4H32z" fill="#BDB8A8"/>'
        + '<path d="M42 22q8-4 16 0" stroke="#D2CCBC" stroke-width="1.6" fill="none"/>';
      case 'noble': return ''
        + '<path d="M37 30q13-11 26 0v7H37z" fill="#1F2129"/>'
        + '<path d="M36 33h28v3H36z" fill="#C9A227"/>';
      case 'guan': return ''
        + '<path d="M28 33q22-21 44 0v6H28z" fill="#2E7D4F"/>'
        + '<path d="M50 9q7 7 0 15" stroke="#C0392B" stroke-width="3.8" fill="none"/>'
        + '<path d="M28 38v10l6 4V38zM72 38v10l-6 4V38z" fill="#1B5232"/>'
        + '<path d="M50 33v8" stroke="#C9A227" stroke-width="2.6"/>';
      case 'zhang': return ''
        + '<path d="M27 34q23-23 46 0v6H27z" fill="#3A3A42"/>'
        + '<path d="M50 9q6 6 0 14" stroke="#C0392B" stroke-width="3.8" fill="none"/>'
        + '<path d="M27 39v11l6 4V39zM73 39v11l-6 4V39z" fill="#22222A"/>'
        + '<path d="M34 32q16-5 32 0" stroke="#4E4E58" stroke-width="1.6"/>';
      default: return '';
    }
  }
  function beardSVG(kind) {
    if (!kind) return '';
    if (kind === 'pharaoh') return '<path d="M47 50h6l1 14q-4 3-8 0z" fill="#1E1B18"/>' +
      '<path d="M47 55h6M47 59h6" stroke="#C9A227" stroke-width="1.2"/>';
    if (kind === 'long') return '<path d="M38 47q12 22 24 0 3 16-6 21-6 4-12 0-9-5-6-21z" fill="#2A2620" opacity=".92"/>';
    if (kind === 'wild') return '<path d="M36 45q14 26 28 0 6 18-8 24-7 4-13-1-12-7-7-23z" fill="#161418"/>';
    if (kind === 'short') return '<path d="M40 50q10 10 20 0 1 8-6 10-5 2-9-1-4-2-5-9z" fill="#2A2620" opacity=".85"/>';
    return '';
  }
  function avatar(p, size) {
    var key = (p._k || (p._k = 'a' + (++AVN)));
    var id = 'g' + key + '_' + (size || 0);
    var skin = p.skin || '#D9A06A', sh = skinShade(skin);
    var bg = p.bg || ['#1b2338', '#0b1120'];
    var hat = hatSVG(p.hat, p);
    var beard = beardSVG(p.beard);
    var apron = p.apron ? '<path d="M36 70h28l5 30H31z" fill="#5A3A22" opacity=".9"/>' : '';
    return '<svg viewBox="0 0 100 100" width="' + (size || 44) + '" height="' + (size || 44) + '" role="img" aria-label="' + esc(p.n) + '">'
      + '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1">'
      + '<stop offset="0" stop-color="' + bg[0] + '"/><stop offset="1" stop-color="' + bg[1] + '"/></linearGradient></defs>'
      + '<rect width="100" height="100" fill="url(#' + id + ')"/>'
      + '<circle cx="50" cy="44" r="35" fill="#ffffff" opacity=".05"/>'
      /* 어깨·옷 */
      + '<path d="M8 100c4-20 20-30 42-30s38 10 42 30z" fill="' + (p.robe || '#33415C') + '"/>'
      + '<path d="M50 70l-9 30h18z" fill="' + (p.robe2 || '#22304A') + '"/>'
      + '<path d="M42 71l8 11 8-11" fill="none" stroke="' + (p.robe2 || '#22304A') + '" stroke-width="2.4"/>'
      + apron
      /* 목·얼굴 */
      + '<rect x="43.5" y="51" width="13" height="17" rx="6" fill="' + sh + '"/>'
      + '<ellipse cx="50" cy="40" rx="16" ry="18.4" fill="' + skin + '"/>'
      + '<ellipse cx="33.6" cy="42" rx="2.6" ry="3.6" fill="' + skin + '"/>'
      + '<ellipse cx="66.4" cy="42" rx="2.6" ry="3.6" fill="' + skin + '"/>'
      /* 머리카락 */
      + '<path d="M33 36q2-17 17-17t17 17q-4-8-17-8t-17 8z" fill="' + (p.hair || '#241F1B') + '"/>'
      /* 눈·눈썹·코·입 */
      + '<path d="M39 35.4q4-2 8-.4M53 35q4-1.6 8 .4" stroke="' + (p.hair || '#241F1B') + '" stroke-width="1.8" fill="none" stroke-linecap="round"/>'
      + '<ellipse cx="43.6" cy="41.6" rx="2" ry="2.3" fill="#22252c"/><circle cx="44.2" cy="40.8" r=".6" fill="#fff" opacity=".85"/>'
      + '<ellipse cx="56.4" cy="41.6" rx="2" ry="2.3" fill="#22252c"/><circle cx="57" cy="40.8" r=".6" fill="#fff" opacity=".85"/>'
      + '<path d="M50 43.6q-1.6 4 1.4 4.6" stroke="' + sh + '" stroke-width="1.5" fill="none" stroke-linecap="round"/>'
      + '<ellipse cx="50" cy="48" rx="11" ry="8" fill="#000" opacity=".045"/>'
      + '<path d="M45.6 51.4q4.4 2.6 8.8 0" stroke="#7A3B32" stroke-width="1.7" fill="none" stroke-linecap="round"/>'
      + beard
      + hat
      + '</svg>';
  }

  /* ─────────────────────────── 상황판 장식 ─────────────────────────── */
  function decoSVG(t) {
    var th = 'var(--th)', th2 = 'var(--th2)';
    if (t === 'pharaoh') return '<svg viewBox="0 0 400 64" preserveAspectRatio="none">'
      + '<circle cx="322" cy="24" r="13" fill="' + th + '" opacity=".5"/>'
      + '<path d="M0 64L70 22l52 42z" fill="' + th2 + '" opacity=".55"/>'
      + '<path d="M92 64l56-32 46 32z" fill="' + th2 + '" opacity=".38"/>'
      + '<path d="M196 64l36-20 30 20z" fill="' + th2 + '" opacity=".3"/>'
      + '<path d="M0 64h400" stroke="' + th + '" stroke-width="1.5" opacity=".4"/></svg>';
    if (t === 'hanbok') return '<svg viewBox="0 0 400 64" preserveAspectRatio="none">'
      + '<path d="M0 30q38-24 76 0t76 0 76 0 76 0 76 0v6H0z" fill="' + th + '" opacity=".45"/>'
      + '<path d="M0 36h400v4H0z" fill="' + th2 + '" opacity=".5"/>'
      + '<path d="M36 40v24M120 40v24M204 40v24M288 40v24M372 40v24" stroke="' + th + '" stroke-width="4" opacity=".3"/></svg>';
    if (t === 'factory') return '<svg viewBox="0 0 400 64" preserveAspectRatio="none">'
      + '<rect x="18" y="22" width="14" height="42" fill="' + th2 + '" opacity=".4"/>'
      + '<rect x="44" y="10" width="10" height="54" fill="' + th + '" opacity=".35"/>'
      + '<rect x="60" y="32" width="40" height="32" fill="' + th2 + '" opacity=".35"/>'
      + '<rect x="240" y="18" width="12" height="46" fill="' + th + '" opacity=".3"/>'
      + '<rect x="262" y="34" width="84" height="30" rx="3" fill="' + th2 + '" opacity=".3"/>'
      + '<path d="M120 30h100v10H120z" fill="' + th2 + '" opacity=".25"/>'
      + '<path d="M0 60h400" stroke="' + th + '" stroke-width="2" opacity=".35"/></svg>';
    if (t === 'village') return '<svg viewBox="0 0 400 64" preserveAspectRatio="none">'
      + '<path d="M0 64V40l34-18 34 18v24z" fill="' + th2 + '" opacity=".35"/>'
      + '<path d="M104 64V44l28-14 28 14v20z" fill="' + th + '" opacity=".28"/>'
      + '<circle cx="330" cy="34" r="18" fill="' + th + '" opacity=".28"/>'
      + '<path d="M288 64V46l22-12 22 12v18z" fill="' + th2 + '" opacity=".32"/>'
      + '<path d="M0 62h400" stroke="' + th + '" stroke-width="2" opacity=".3"/></svg>';
    return '<svg viewBox="0 0 400 64" preserveAspectRatio="none">'
      + '<path d="M0 64l60-34 44 22 40-28 46 30 40-18 50 28z" fill="' + th2 + '" opacity=".35"/>'
      + '<path d="M300 64V16h6v48z" fill="#2a2a33"/>'
      + '<path d="M306 16h34v16l-17-4-17 4z" fill="' + th + '" opacity=".65"/>'
      + '<path d="M338 64V26h5v38z" fill="#2a2a33"/>'
      + '<path d="M343 26h30v14l-15-4-15 4z" fill="' + th + '" opacity=".5"/></svg>';
  }

  /* ─────────────────────────── 화면 그리기 ─────────────────────────── */
  function T() { return THEMES[state.theme]; }
  function P(i) { return T().people[i]; }

  function swOf(k) {
    return ({ pharaoh: '#E0B25A', hanbok: '#E4572E', factory: '#38BDF8', village: '#7BC96F',
      three: '#E23B3B', chaebol: '#D9C07A', rome: '#8E3B2E' })[k] || '#E0B25A';
  }
  function renderThemeChips() {
    var box = $('#themeChips'); box.innerHTML = '';
    THEME_ORDER.forEach(function (k) {
      var th = THEMES[k];
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'tchip';
      b.setAttribute('aria-pressed', String(k === state.theme));
      b.innerHTML = '<span class="av">' + avatar(th.people[0], 26) + '</span>'
        + '<span>' + esc(th.name) + '</span><span class="sw" style="background:' + swOf(k) + '"></span>';
      b.onclick = function () { setTheme(k); };
      box.appendChild(b);
    });
  }

  function setTheme(k) {
    if (!THEMES[k]) return;
    state.theme = k;
    document.documentElement.setAttribute('data-theme', k);
    lsSet(LS.theme, k);
    applyBg();
    renderThemeChips(); renderBoard(); renderExamples(); renderStore();
  }

  function advisorStatus(i) {
    if (!state.running || !state.meeting) return '';
    var shown = state.meeting._shown || 0;
    if (shown >= i) return 'done';
    if (shown === i - 1) return 'speaking';
    return '';
  }

  function renderBoard() {
    var th = T();
    $('#boardTitle').textContent = th.board;
    $('#boardSub').textContent = '대표 1 · 참모 4 · ' + (state.running ? '회의 중' : '대기');
    $('#bheadNm').textContent = th.name;
    $('#bheadSt').textContent = state.running ? '참모들이 토론하고 있습니다' : '모두 자리에서 대기';
    $('#brandMk').textContent = ({ factory: '⚙', three: '⚔', village: '⌂', hanbok: '☯', chaebol: '♛', rome: '︎✶' })[state.theme] || '◈';

    var boss = P(0);
    $('#bossName').textContent = '김태수 대표';
    $('#bossTag').textContent = th.bossTitle;
    $('#bossRole').textContent = '총괄 · 최종 결정';
    $('#bossState').textContent = state.running ? '회의를 지켜보고 있습니다' : '상황판을 보고 있습니다';
    var pic = $('#bossPic');
    if (state.face) pic.innerHTML = '<img alt="내 얼굴" src="' + state.face + '">';
    else pic.innerHTML = photoAv(0, 58) || ('<span class="av">' + avatar(boss, 58) + '</span>');

    var grid = $('#advGrid'); grid.innerHTML = '';
    for (var i = 1; i <= 4; i++) {
      (function (i) {
        var p = P(i), st = advisorStatus(i);
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'adv' + (st === 'speaking' ? ' speaking' : (st === 'done' ? ' done' : ''));
        b.innerHTML = '<div class="hp"><span class="avbox">' + (photoAv(i, 42) || avatar(p, 42)) + '</span>'
          + '<div style="min-width:0"><div class="nm">' + esc(p.n) + '</div><div class="rl">' + esc(p.r) + '</div></div></div>'
          + '<div class="line">' + esc(p.line) + '</div>'
          + '<div class="foot"><span class="led ' + (st === 'speaking' ? 'o live' : st === 'done' ? 'g' : 'a') + '"></span>'
          + '<span>' + (st === 'speaking' ? '발언 중' : st === 'done' ? '발언 완료' : '대기') + '</span>'
          + '<span class="st">1:1 대화</span></div>';
        b.onclick = function () { openChat(i); };
        b.setAttribute('aria-label', p.n + ' ' + p.r + ' — 1:1 대화 열기');
        grid.appendChild(b);
      })(i);
    }
    $('#deco').innerHTML = decoSVG(state.theme);
    renderCrew(th);
  }

  /* 411 — 테마 7왕국: 대장(남자) 1 + 신하(여자) 4가 각자 일하는 실사.
     사람마다 서 있는 자리가 달라서 이름표 좌표를 테마별로 둔다. people[0] = 대장, 나머지 4명이 참모. */
  var CREW_POS = {
    pharaoh: [50, 9, 27, 72, 88],
    hanbok:  [38, 6, 17, 55, 78],
    factory: [42, 7, 21, 62, 87],
    village: [40, 8, 20, 58, 80],
    three:   [62, 22, 92, 78, 38],
    chaebol: [47, 8, 24, 68, 90],
    rome:    [42, 10, 22, 65, 85]
  };
  var CREW_Y = { pharaoh: 62, hanbok: 60, factory: 58, village: 62, three: 62, chaebol: 64, rome: 64 };
  function crewX(i) {
    var a = CREW_POS[state.theme] || CREW_POS.pharaoh;
    return a[i] == null ? 50 : a[i];
  }
  function renderCrew(th) {
    var box = $('#crewline');
    if (!box) return;
    var src = (bgMap()[state.theme]) || BG_SRC[state.theme] || '';
    var ppl = (th.people || []).slice(0, 5);
    var ty = CREW_Y[state.theme] == null ? 62 : CREW_Y[state.theme];
    var h = '<img src="' + esc(src) + '" alt="' + esc(th.name) + ' 실사 인물" loading="lazy">';
    ppl.forEach(function (p, i) {
      h += '<span class="ctag" style="left:' + crewX(i) + '%;top:' + ty + '%">' + esc(p.n) + '</span>';
    });
    box.innerHTML = h;
  }

  /* 403·411 — 카드 초상도 같은 실사에서 그 사람 자리를 잘라 쓴다 */
  function photoAv(i, size) {
    var src = (bgMap()[state.theme]) || BG_SRC[state.theme] || '';
    if (!src) return '';
    return '<span class="pav" style="width:' + size + 'px;height:' + size + 'px;background-image:url(\'' + src + '\');background-size:480% auto;background-position:' + crewX(i) + '% 14%"></span>';
  }

  function renderExamples() {
    var th = T();
    var ex = [
      '신하리 풀빌라 1호를 3억에 내놓으려면 이번 주에 무엇부터 해야 할까?',
      '이번 달 안에 쇼룸 첫 결제를 만들려면 어디에 힘을 모아야 할까?',
      '쿠팡 위탁 상품 하나를 골라 첫 판매를 붙이려면?',
      '새로 들어온 교환 매물을 어떤 순서로 검토할까?'
    ];
    var box = $('#exRow'); box.innerHTML = '';
    ex.forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'ex'; b.textContent = t;
      b.onclick = function () { $('#agenda').value = t; $('#agenda').focus(); };
      box.appendChild(b);
    });
  }

  /* ─────────────────────────── 열쇠 ─────────────────────────── */
  function maskKey(k) { return k ? k.slice(0, 4) + '···' + k.slice(-4) : ''; }
  function renderKey() {
    var ok = !!state.key;
    var chip = $('#keyChip'), led = $('#keyLed');
    chip.classList.toggle('ok', ok);
    led.className = 'led ' + (ok ? 'g' : 'a');
    $('#keyChipTx').textContent = ok ? '열쇠 연결됨' : '열쇠 없음';
    $('#keyPhLed').className = 'led ' + (ok ? 'g' : 'o');
    $('#keyDelRow').hidden = !ok;
    $('#keyCard').classList.toggle('min', ok);
    if (ok) {
      $('#keyIn').value = '';
      $('#keyIn').placeholder = '저장된 열쇠 ' + maskKey(state.key) + ' — 바꾸려면 새 키를 넣으세요';
      setKeyMsg('ok', '이 브라우저에 열쇠가 저장되어 있습니다. 참모들이 실제 AI로 답합니다.');
    } else {
      $('#keyIn').placeholder = '무료 API 키를 붙여 넣으세요';
      setKeyMsg('', '');
    }
    var db = $('#demoBtn');
    if (state.demoUsed) {
      db.textContent = '맛보기 사용함';
      db.setAttribute('aria-disabled', 'true');
      db.style.opacity = '.45';
    } else {
      db.textContent = '맛보기 1회';
      db.removeAttribute('aria-disabled');
      db.style.opacity = '';
    }
    $('#runHint').textContent = ok
      ? '열쇠 연결됨 — 안건과 사진이 실제 AI 참모에게 전달됩니다.'
      : (state.demoUsed ? '맛보기를 이미 사용했습니다. 무료 열쇠를 넣으면 계속 쓸 수 있습니다.' : '열쇠 없이도 맛보기 1회를 볼 수 있습니다(예시 답변).');
  }
  function setKeyMsg(kind, msg) {
    var el = $('#keyMsg');
    el.className = 'keymsg' + (kind ? ' ' + kind : '');
    el.textContent = msg || '';
  }

  var MODELS = ['gemini-flash-lite-latest', 'gemini-2.5-flash-lite', 'gemini-2.0-flash', 'gemini-2.5-flash'];
  var EP = 'https://generativelanguage.googleapis.com/v1beta/models/';

  function apiErrText(status, body) {
    var b = String(body || '');
    if (status === 400 && /API key not valid|API_KEY_INVALID|invalid.*api key/i.test(b)) return '열쇠가 올바르지 않습니다. AI Studio에서 만든 키를 그대로 붙여 넣어 주세요.';
    if (status === 403) return '이 열쇠로는 호출이 막혔습니다(403). 키 제한 설정을 확인해 주세요.';
    if (status === 429) return '무료 사용량이 잠깐 찼습니다(429). 1분 뒤에 다시 해 보시면 됩니다.';
    if (status === 404) return '이 열쇠에 쓸 수 있는 모델을 찾지 못했습니다(404).';
    if (status >= 500) return '구글 쪽이 잠깐 응답하지 않습니다(' + status + '). 잠시 뒤 다시 시도해 주세요.';
    return '연결하지 못했습니다 (' + status + (b ? ' · ' + b.slice(0, 120) : '') + ')';
  }

  function geminiParts(text, photos, role) {
    var parts = [{ text: text }];
    (photos || []).slice(0, 2).forEach(function (ph) {
      var m = /^data:([^;]+);base64,(.*)$/.exec(ph.data || '');
      if (m) parts.push({ inline_data: { mime_type: m[1], data: m[2] } });
    });
    return parts;
  }

  function callGemini(parts, json) {
    var key = state.key;
    if (!key) return Promise.reject(new Error('NO_KEY'));
    var i = 0, last = '';
    function attempt() {
      if (i >= MODELS.length) return Promise.reject(new Error(last || 'no model'));
      var model = MODELS[i++];
      var body = {
        contents: [{ role: 'user', parts: parts }],
        generationConfig: { temperature: 0.85, maxOutputTokens: 2048 },
        safetySettings: [
          { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_ONLY_HIGH' },
          { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_ONLY_HIGH' }
        ]
      };
      if (json) body.generationConfig.responseMimeType = 'application/json';
      return fetch(EP + model + ':generateContent?key=' + encodeURIComponent(key), {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
      }).then(function (res) {
        return res.text().then(function (txt) {
          if (res.ok) {
            var j;
            try { j = JSON.parse(txt); } catch (e) { throw new Error('응답을 읽지 못했습니다.'); }
            var cand = (j.candidates || [])[0] || {};
            var out = ((cand.content || {}).parts || []).map(function (p) { return p.text || ''; }).join('').trim();
            if (!out) {
              var br = (j.promptFeedback || {}).blockReason;
              throw new Error(br ? '이 안건은 안전 정책에 걸려 답을 받지 못했습니다(' + br + ').' : '빈 응답이 왔습니다. 다시 시도해 주세요.');
            }
            return { text: out, model: model };
          }
          if (res.status === 404 || (res.status === 400 && /not found|not supported|unknown name/i.test(txt))) {
            last = apiErrText(res.status, txt); return attempt();
          }
          throw new Error(apiErrText(res.status, txt));
        });
      });
    }
    return attempt();
  }

  function checkKey() {
    var k = ($('#keyIn').value || '').trim().replace(/\s+/g, '');
    if (!k) { setKeyMsg('err', '열쇠를 넣어 주세요.'); $('#keyIn').focus(); return; }
    var btn = $('#keySave');
    btn.disabled = true; btn.textContent = '확인 중';
    setKeyMsg('', '구글에 열쇠를 확인하는 중…');
    fetch('https://generativelanguage.googleapis.com/v1beta/models?key=' + encodeURIComponent(k) + '&pageSize=1')
      .then(function (r) { return r.text().then(function (t) { return { ok: r.ok, status: r.status, t: t }; }); })
      .then(function (o) {
        if (o.ok) return true;
        /* 목록이 막힌 경우 아주 짧은 생성 호출로 확인 */
        if (o.status === 400 && /API key not valid|API_KEY_INVALID/i.test(o.t)) throw new Error(apiErrText(400, o.t));
        return fetch(EP + MODELS[0] + ':generateContent?key=' + encodeURIComponent(k), {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: '안녕' }] }], generationConfig: { maxOutputTokens: 8 } })
        }).then(function (r2) { return r2.text().then(function (t2) { if (!r2.ok) throw new Error(apiErrText(r2.status, t2)); return true; }); });
      })
      .then(function () {
        state.key = k;
        var saved = lsSet(LS.key, k);
        btn.disabled = false; btn.textContent = '연결';
        renderKey();
        setKeyMsg('ok', '연결됐습니다 — 이제 참모들이 내 안건·사진으로 실제 답합니다.' + (saved ? '' : ' (이 브라우저는 저장을 막아 두어 창을 닫으면 지워집니다)'));
        toast('열쇠 연결됨 — 실제 AI 참모와 회의할 수 있습니다');
      })
      .catch(function (e) {
        btn.disabled = false; btn.textContent = '연결';
        setKeyMsg('err', e.message || '연결하지 못했습니다.');
      });
  }

  /* ─────────────────────────── 사진 ─────────────────────────── */
  function fileToDataURL(file, max, square) {
    return new Promise(function (resolve, reject) {
      var make = (window.createImageBitmap ? createImageBitmap(file, { imageOrientation: 'from-image' })
        : Promise.reject(new Error('no bitmap')));
      make.then(function (bm) {
        var w = bm.width, h = bm.height, sx = 0, sy = 0, sw = w, sh = h;
        if (square) { var s = Math.min(w, h); sx = (w - s) / 2; sy = (h - s) / 2; sw = sh = s; }
        var scale = Math.min(1, max / Math.max(sw, sh));
        var cw = Math.round(sw * scale), chh = Math.round(sh * scale);
        var c = document.createElement('canvas'); c.width = cw; c.height = chh;
        c.getContext('2d').drawImage(bm, sx, sy, sw, sh, 0, 0, cw, chh);
        try { bm.close(); } catch (e) { }
        resolve(c.toDataURL('image/jpeg', 0.82));
      }).catch(function () {
        var img = new Image();
        img.onload = function () {
          var w = img.width, h = img.height, sx = 0, sy = 0, sw = w, sh = h;
          if (square) { var s = Math.min(w, h); sx = (w - s) / 2; sy = (h - s) / 2; sw = sh = s; }
          var scale = Math.min(1, max / Math.max(sw, sh));
          var c = document.createElement('canvas'); c.width = Math.round(sw * scale); c.height = Math.round(sh * scale);
          c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', 0.82));
        };
        img.onerror = function () { reject(new Error('사진을 읽지 못했습니다.')); };
        img.src = URL.createObjectURL(file);
      });
    });
  }

  function addPhotos(files) {
    var list = Array.prototype.slice.call(files || []).slice(0, 3 - state.photos.length);
    if (!list.length) return;
    Promise.all(list.map(function (f) { return fileToDataURL(f, 900, false); })).then(function (urls) {
      urls.forEach(function (u) { state.photos.push({ data: u }); });
      renderAtts();
      toast('사진 ' + urls.length + '장을 회의에 함께 올립니다');
    }).catch(function (e) { toast(e.message || '사진을 넣지 못했습니다'); });
  }
  function renderAtts() {
    var box = $('#attRow'); box.innerHTML = '';
    state.photos.forEach(function (p, i) {
      var d = document.createElement('div'); d.className = 'att';
      d.innerHTML = '<img alt="첨부 사진 ' + (i + 1) + '" src="' + p.data + '"><button class="x" aria-label="사진 빼기">✕</button>';
      d.querySelector('.x').onclick = function () { state.photos.splice(i, 1); renderAtts(); };
      box.appendChild(d);
    });
  }

  /* ─────────────────────────── 회의 ─────────────────────────── */
  var ROLE_LABEL = { strategy: '전략', money: '자금', sales: '영업', tech: '기술' };

  function buildPrompt(agenda) {
    var th = T();
    var advs = [1, 2, 3, 4].map(function (i) { var p = P(i); return p.n + '(' + p.r + ')'; }).join(', ');
    return '너는 KTS "원클릭 AI 군단실"의 회의 진행자다. 아래 테마의 참모 4명이 대표의 안건을 서로 다른 관점에서 짧게 토론하고, 대표가 바로 결정할 수 있는 결론과 실행 지시서를 만든다.\n'
      + '테마: ' + th.name + '\n참모: ' + advs + '\n'
      + '안건: ' + agenda + '\n\n'
      + '규칙:\n'
      + '1) 각 참모는 2~3문장. 자기 관점(전략=순서·위험, 자금=돈·한도, 영업=상대·설득, 기술=반복·품질)에서 말하고, 서로의 말을 한 번씩은 받아 친다.\n'
      + '2) 확인하지 않은 숫자·사실을 지어내지 않는다. 모르면 "확인 필요"라고 쓴다.\n'
      + '3) 결론은 3문장 이내. "이번 주에 무엇을, 무엇부터"가 드러나게.\n'
      + '4) 실행 지시서는 4~6단계. 각 단계에 담당(참모 이름 또는 대표), 할 일, 끝난 기준(확인 방법)을 쓴다.\n'
      + '5) 대표가 하지 말아야 할 일(돈·계약·발송·삭제)은 확인이 필요하다고 분명히 적는다.\n'
      + '6) 인사말·설명 없이 아래 JSON만 출력한다.\n'
      + '{"turns":[{"role":"' + ROLE_LABEL.strategy + '","say":""},{"role":"' + ROLE_LABEL.money + '","say":""},{"role":"' + ROLE_LABEL.sales + '","say":""},{"role":"' + ROLE_LABEL.tech + '","say":""}],"conclusion":"","orders":[{"who":"","what":"","done":""}]}';
  }

  function parseMeeting(text) {
    var s = String(text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    var a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a >= 0 && b > a) s = s.slice(a, b + 1);
    var o;
    try { o = JSON.parse(s); } catch (e) { o = null; }
    if (!o || typeof o !== 'object') throw new Error('회의 결과 형식이 예상과 달랐습니다. 다시 한 번 소집해 주세요.');
    var turns = Array.isArray(o.turns) ? o.turns.filter(function (t) { return t && (t.say || t.text); }).map(function (t) {
      return { role: String(t.role || '').slice(0, 12), say: norm(t.say || t.text || '') };
    }) : [];
    var orders = Array.isArray(o.orders) ? o.orders.filter(function (x) { return x && (x.what || x.t); }).map(function (x) {
      return { who: norm(x.who || ''), what: norm(x.what || x.t || ''), done: norm(x.done || x.check || '') };
    }) : [];
    var concl = norm(o.conclusion || o.concl || '');
    if (!concl && !turns.length) throw new Error('회의 결과가 비어 있습니다. 다시 소집해 주세요.');
    return { turns: turns, conclusion: concl, orders: orders, model: o.model || '' };
  }

  /* 맛보기(예시) — 열쇠 없이 1회 */
  function demoMeeting(agenda) {
    var th = T(), p1 = P(1), p2 = P(2), p3 = P(3), p4 = P(4);
    var q = agenda.length > 54 ? agenda.slice(0, 54) + '…' : agenda;
    var turns = [
      { role: ROLE_LABEL.strategy, who: p1.n, say: '「' + q + '」를 세 덩이로 나눠 봤습니다. 이번 주에 끝나는 일, 3주짜리, 돈이 더 드는 일입니다. 지금은 첫 덩이만 건드려야 하고, 나머지는 숫자가 확인된 뒤에 움직이는 게 맞습니다.' },
      { role: ROLE_LABEL.money, who: p2.n, say: '돈은 두 줄만 보면 됩니다 — 이번 주에 나갈 돈과 다음 달에 들어올 돈. 예상 수익을 먼저 말하지 말고, 최악의 경우 얼마까지 견딜 수 있는지부터 정해 두시죠. 그 선을 넘으면 제가 다시 보고드리겠습니다.' },
      { role: ROLE_LABEL.sales, who: p3.n, say: '상대가 이걸 왜 골라야 하는지 한 문장으로 말할 수 있어야 합니다. 지금은 설명이 길어지면 질문이 옵니다. 한 문장으로 줄이고, 그 문장을 문자·포스터·첫 통화에 똑같이 쓰는 게 좋습니다.' },
      { role: ROLE_LABEL.tech, who: p4.n, say: '손이 두 번 이상 가는 일은 먼저 줄입시다. 같은 안내를 세 번 쓰고 있다면 한 장으로 만들면 됩니다. 이번 주에는 반복 작업 하나만 정리해도 다음 회의가 절반으로 줄어듭니다.' }
    ];
    var orders = [
      { who: p1.n, what: '안건에 필요한 숫자 3개(비용·기한·상대 조건)를 종이에 적어 확인', done: '세 줄이 채워지고 모르는 칸은 "확인 필요"로 표시됨' },
      { who: p2.n, what: '이번 주 지출 상한과 손절선을 정해 대표께 올리기', done: '대표가 상한 금액을 한 번 말함' },
      { who: p3.n, what: '상대에게 보낼 한 문장과 첫 문의처 3곳 정리', done: '문장 1개·연락처 3개가 저장됨' },
      { who: p4.n, what: '반복 작업 1개를 한 장(양식·템플릿)으로 바꾸기', done: '같은 일을 두 번 다시 만들지 않음' },
      { who: '대표', what: '돈이 나가는 결정·계약·발송은 직접 확인', done: '실행 전 대표 확인 1회' }
    ];
    return {
      turns: turns,
      conclusion: '이번 주 목표는 하나입니다 — 「' + q + '」에 필요한 숫자 3개를 채우고, 상대에게 보낼 한 문장을 만드는 것. 돈이 나가는 결정은 숫자가 확인된 뒤에 하십시오. 다음 회의에서 확인된 숫자만 들고 오면, 제가 순서를 다시 짜 드리겠습니다.',
      orders: orders, demo: true
    };
  }

  function runMeeting() {
    if (state.running) return;
    var agenda = ($('#agenda').value || '').trim();
    if (!agenda) {
      $('#agenda').focus();
      toast('안건을 한 줄 적어 주세요 — 예시를 눌러도 됩니다');
      return;
    }
    if (!state.key && state.demoUsed) {
      showMeetingError('맛보기를 이미 사용했습니다. ', '무료 열쇠를 넣으면 내 안건·사진으로 참모들이 실제로 답합니다. 위 「내 열쇠 연결」에서 1분이면 됩니다.');
      return;
    }
    state.running = true;
    $('#mPhLed').className = 'led o live';
    var meeting = {
      id: uid(), at: new Date().toISOString(), theme: state.theme, themeName: T().name,
      agenda: agenda, turns: [], conclusion: '', orders: [], demo: false, error: ''
    };
    state.meeting = meeting;
    $('#meeting').hidden = false;
    $('#mQ').innerHTML = '<b>안건</b> · ' + esc(agenda);
    $('#mSub').textContent = T().name + ' · ' + (state.key ? '실제 AI' : '맛보기');
    $('#turns').innerHTML = '';
    $('#resBox').innerHTML = '';
    renderBoard();
    $('#meeting').scrollIntoView({ behavior: 'smooth', block: 'start' });

    var work;
    if (state.key) {
      var prompt = buildPrompt(agenda);
      work = callGemini(geminiParts(prompt, state.photos), true).then(function (r) {
        var m = parseMeeting(r.text);
        m.demo = false; m.model = r.model;
        return m;
      });
    } else {
      work = new Promise(function (res) { setTimeout(function () { res(demoMeeting(agenda)); }, 700); });
    }

    work.then(function (m) {
      if (!m.demo && !state.key) throw new Error('NO_KEY');
      meeting.turns = m.turns; meeting.conclusion = m.conclusion; meeting.orders = m.orders; meeting.demo = !!m.demo;
      if (m.demo) { state.demoUsed = true; lsSet(LS.demo, '1'); renderKey(); }
      return revealTurns(meeting);
    }).catch(function (e) {
      state.running = false;
      renderBoard();
      if (e && e.message === 'NO_KEY') { showMeetingError('열쇠가 없습니다. ', '위에서 무료 열쇠를 연결하거나 맛보기를 눌러 주세요.'); return; }
      showMeetingError('회의를 마치지 못했습니다. ', (e && e.message ? e.message : '') + ' 열쇠와 인터넷 연결을 확인한 뒤 다시 소집해 주세요.');
    });
  }

  function revealTurns(m) {
    return new Promise(function (resolve) {
      var i = 0;
      function step() {
        if (i >= m.turns.length) { finishMeeting(m); resolve(); return; }
        var t = m.turns[i];
        var name = t.who || nameByRole(t.role);
        var idx = pickIdx(name, t.role);
        var wrap = document.createElement('div'); wrap.className = 'turn typing';
        wrap.innerHTML = '<span class="avbox">' + avatar(P(idx), 30) + '</span>'
          + '<div class="tx"><span class="who">' + esc(name) + ' · ' + esc(t.role) + '</span>'
          + '<span class="tdots"><i></i><i></i><i></i></span></div>';
        $('#turns').appendChild(wrap);
        renderBoard();
        setTimeout(function () {
          wrap.classList.remove('typing');
          wrap.querySelector('.tx').innerHTML = '<span class="who">' + esc(name) + ' · ' + esc(t.role) + '</span>' + esc(t.say);
          m.turnsShown = (m.turnsShown || 0) + 1;
          m._shown = (m._shown || 0) + 1;
          i++;
          step();
        }, 620);
      }
      step();
    });
  }
  function indexByRole(role) {
    if (role.indexOf('자금') >= 0) return 2;
    if (role.indexOf('영업') >= 0) return 3;
    if (role.indexOf('기술') >= 0) return 4;
    return 1;
  }
  function nameByRole(role) { return P(indexByRole(role)).n; }
  function pickIdx(name, role) {
    for (var i = 1; i <= 4; i++) if (name && P(i).n === name) return i;
    return indexByRole(role || '');
  }

  function finishMeeting(m) {
    state.running = false;
    renderBoard();
    var box = $('#resBox');
    var orders = m.orders.map(function (o, i) {
      return '<div class="order"><span class="n">' + (i + 1) + '</span><div class="c">'
        + '<span class="w">' + esc(o.who || '담당') + '</span> · ' + esc(o.what)
        + (o.done ? '<div class="d">끝난 기준 · ' + esc(o.done) + '</div>' : '')
        + '</div></div>';
    }).join('');
    box.innerHTML = '<div class="res">'
      + '<span class="lbl">결론' + (m.demo ? '<span class="demotag">맛보기 예시</span>' : '') + '</span>'
      + '<div class="concl">' + esc(m.conclusion) + '</div>'
      + (orders ? '<div style="margin-top:11px"><span class="lbl">실행 지시서</span><div class="orders">' + orders + '</div></div>' : '')
      + '<div class="acts">'
      + '<button class="btn tiny" id="meetPrev">크게 보기</button>'
      + '<button class="btn tiny" id="meetCopy">지시서 복사</button>'
      + '<button class="btn tiny" id="meetTxt">텍스트 저장</button>'
      + '<button class="btn tiny" id="meetHtml">HTML 저장</button>'
      + '</div></div>';
    $('#mSub').textContent = T().name + ' · ' + (m.demo ? '맛보기' : '실제 AI') + ' · ' + stamp(m.at);
    $('#mPhLed').className = 'led g';
    $('#meetPrev').onclick = function () { openPreview(m); };
    $('#meetCopy').onclick = function () { copyText(reportText(m), '지시서를 복사했습니다'); };
    $('#meetTxt').onclick = function () { saveTxt(m); };
    $('#meetHtml').onclick = function () { saveHtml(m); };
    addToStore(m);
    toast('회의 끝 — 결론과 실행 지시서가 나왔습니다');
  }

  function showMeetingError(head, body) {
    $('#meeting').hidden = false;
    $('#mSub').textContent = '중단';
    $('#mPhLed').className = 'led a';
    $('#resBox').innerHTML = '<div class="errbox"><b>' + esc(head) + '</b>' + esc(body) + '</div>';
    $('#meeting').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ─────────────────────────── 1:1 대화 ─────────────────────────── */
  function openChat(i) {
    $('#toast').classList.remove('on');
    var p = P(i);
    state.chat.idx = i;
    if (!state.chat.history[i]) {
      state.chat.history[i] = [{ role: 'ai', text: '무엇을 도와드릴까요? 저는 ' + p.r.split(' · ')[0] + ' 자리에서 봅니다. 제가 시키지 않은 일은 먼저 확인받고 움직이겠습니다.' }];
    }
    $('#chatName').textContent = p.n;
    $('#chatRole').textContent = p.r + ' · ' + T().name;
    $('#chatAv').innerHTML = avatar(p, 38);
    renderChat();
    $('#chatSheet').classList.add('on');
    $('#chatSheet').setAttribute('aria-hidden', 'false');
    setTimeout(function () { $('#chatIn').focus(); }, 120);
  }
  function renderChat() {
    var i = state.chat.idx; if (i < 0) return;
    var box = $('#chatBody'); box.innerHTML = '';
    (state.chat.history[i] || []).forEach(function (m) {
      var d = document.createElement('div');
      d.className = 'msg ' + (m.role === 'me' ? 'me' : m.role === 'sys' ? 'sys' : 'ai');
      d.textContent = m.text;
      box.appendChild(d);
    });
    box.scrollTop = box.scrollHeight;
  }
  function pushChat(m) {
    var i = state.chat.idx; if (i < 0) return;
    state.chat.history[i].push(m); renderChat();
  }

  function chatPrompt(i, q) {
    var p = P(i), th = T();
    var hist = (state.chat.history[i] || []).slice(-8).map(function (m) { return (m.role === 'me' ? '대표: ' : '나: ') + m.text; }).join('\n');
    return '너는 KTS "원클릭 AI 군단실"의 ' + th.name + ' 참모 ' + p.n + '(' + p.r + ')다.\n'
      + '성격: ' + p.line + '. 말투는 짧고 분명한 한국어 존댓말.\n'
      + '규칙: (1) 시키지 않은 일은 실행 전에 "~해도 될까요?"라고 먼저 확인한다. (2) 돈·계약·발송·삭제는 반드시 대표 확인을 받는다. (3) 모르는 숫자는 지어내지 않고 "확인 필요"라고 말한다. (4) 답은 3~4문장, 마지막에 다음 행동 1개를 제안한다.\n'
      + (hist ? '지난 대화:\n' + hist + '\n' : '')
      + '대표: ' + q;
  }

  function sendChat() {
    var q = ($('#chatIn').value || '').trim();
    if (!q) return;
    var i = state.chat.idx; if (i < 0) return;
    $('#chatIn').value = '';
    pushChat({ role: 'me', text: q });
    var p = P(i);
    var typing = document.createElement('div');
    typing.className = 'msg ai'; typing.id = 'chatTyping';
    typing.innerHTML = '<span class="tdots"><i></i><i></i><i></i></span>';
    $('#chatBody').appendChild(typing);
    $('#chatBody').scrollTop = $('#chatBody').scrollHeight;

    function done(text) {
      var t = $('#chatTyping'); if (t) t.remove();
      pushChat({ role: 'ai', text: text });
      if (!state.key) pushChat({ role: 'sys', text: '맛보기 답변입니다 — 무료 열쇠를 넣으면 실제로 대화합니다.' });
    }
    if (state.key) {
      callGemini([{ text: chatPrompt(i, q) }], false).then(function (r) { done(norm(r.text)); })
        .catch(function (e) { done('지금 연결이 막혔습니다 — ' + (e.message || '다시 시도해 주세요.')); });
    } else {
      setTimeout(function () { done(demoChat(i, q)); }, 650);
    }
  }

  function demoChat(i, q) {
    var p = P(i);
    if (i === 1) return '「' + (q.length > 40 ? q.slice(0, 40) + '…' : q) + '」 — 순서부터 정리하겠습니다. 다만 제가 임의로 결정하지는 않겠습니다. ① 이번 주에 끝내야 하는 건가요, ② 돈이 나가는 일인가요? 이 두 가지만 알려 주시면, 확인이 필요한 항목과 바로 할 수 있는 항목을 갈라서 올리겠습니다.';
    if (i === 2) return '숫자로 먼저 보겠습니다. 지금 확인된 금액과 기한이 없으면 제가 추정하지 않겠습니다. 이번에 쓸 수 있는 상한과 들어올 돈의 시점만 알려 주세요 — 그 두 줄로 계산해 보고, 넘으면 멈추는 선을 같이 정하겠습니다.';
    if (i === 3) return '상대가 누구인지가 먼저입니다. 한 문장으로 "왜 이걸 골라야 하는지"를 만들고, 그 문장으로 첫 연락을 드릴까요? 보내기 전에 문장과 대상만 확인받겠습니다. 발송은 대표가 누르시는 게 맞습니다.';
    return '반복되는 일부터 줄이겠습니다. 지금 같은 안내를 두 번 이상 만들고 있는 게 있으면 알려 주세요. 제가 양식 한 장으로 바꾸는 안을 먼저 올리고, 바꿔도 되는지 확인받은 뒤 손대겠습니다.';
  }

  /* ─────────────────────────── 보고서/저장 ─────────────────────────── */
  function reportText(m) {
    var lines = [];
    lines.push('[KTS 원클릭 · AI 군단실 — 실행 지시서]');
    lines.push('테마: ' + (m.themeName || T().name));
    lines.push('일시: ' + stamp(m.at));
    if (m.demo) lines.push('구분: 맛보기(예시 답변)');
    lines.push('');
    lines.push('■ 안건');
    lines.push(m.agenda || '');
    lines.push('');
    lines.push('■ 결론');
    lines.push(m.conclusion || '');
    if ((m.orders || []).length) {
      lines.push('');
      lines.push('■ 실행 지시');
      m.orders.forEach(function (o, i) {
        lines.push((i + 1) + '. [' + (o.who || '담당') + '] ' + o.what + (o.done ? '  (끝난 기준: ' + o.done + ')' : ''));
      });
    }
    if ((m.turns || []).length) {
      lines.push('');
      lines.push('■ 회의 요지');
      m.turns.forEach(function (t) { lines.push('- ' + (t.who || nameByRole(t.role)) + ' (' + t.role + '): ' + t.say); });
    }
    lines.push('');
    lines.push('— KTS 원클릭 · autooneclick.com/corps-room/');
    return lines.join('\n');
  }

  function reportHTML(m) {
    var orders = (m.orders || []).map(function (o, i) {
      return '<li><b>' + esc(o.who || '담당') + '</b> · ' + esc(o.what)
        + (o.done ? '<div class="dn">끝난 기준 · ' + esc(o.done) + '</div>' : '') + '</li>';
    }).join('');
    var turns = (m.turns || []).map(function (t) {
      return '<li><b>' + esc(t.who || nameByRole(t.role)) + '</b> <span class="dn">' + esc(t.role) + '</span><div class="dn">' + esc(t.say) + '</div></li>';
    }).join('');
    return '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8">'
      + '<meta name="viewport" content="width=device-width, initial-scale=1">'
      + '<title>실행 지시서 — ' + esc((m.agenda || '').slice(0, 40)) + '</title>'
      + '<style>body{margin:0;background:#0a1327;color:#E7EEFA;font-family:-apple-system,BlinkMacSystemFont,"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif;line-height:1.65}'
      + '.wrap{max-width:760px;margin:0 auto;padding:34px 22px 60px}'
      + '.bar{height:4px;background:linear-gradient(90deg,#FF6B00,#FF8A33);border-radius:2px;margin-bottom:22px}'
      + 'h1{font-size:21px;letter-spacing:-.5px;margin:0 0 6px}.meta{font-size:11.5px;color:#8FA1BC}'
      + 'h2{font-size:12.5px;color:#FF8A33;letter-spacing:.04em;margin:24px 0 8px}'
      + 'p{font-size:13px;margin:0;white-space:pre-wrap}'
      + 'ul,ol{margin:0;padding-left:19px}li{font-size:12.5px;margin-bottom:8px}'
      + '.dn{font-size:11px;color:#93A4BE}' + '.foot{margin-top:30px;font-size:10.5px;color:#7C8DA6;border-top:1px solid #26385c;padding-top:12px}'
      + '@media print{body{background:#fff;color:#111}.wrap{padding:0}.bar{background:#FF6B00}h2{color:#C24E00}.dn{color:#555}.meta{color:#666}}</style>'
      + '</head><body><div class="wrap"><div class="bar"></div>'
      + '<h1>실행 지시서</h1>'
      + '<div class="meta">' + esc(m.themeName || T().name) + ' · ' + esc(stamp(m.at)) + (m.demo ? ' · 맛보기(예시)' : '') + '</div>'
      + '<h2>안건</h2><p>' + esc(m.agenda || '') + '</p>'
      + '<h2>결론</h2><p>' + esc(m.conclusion || '') + '</p>'
      + (orders ? '<h2>실행 지시</h2><ol>' + orders + '</ol>' : '')
      + (turns ? '<h2>회의 요지</h2><ul>' + turns + '</ul>' : '')
      + '<div class="foot">KTS 원클릭 · AI 군단실 — autooneclick.com/corps-room/</div>'
      + '</div></body></html>';
  }

  function download(name, text, mime) {
    var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1200);
  }
  function fileBase(m) {
    var d = new Date(m.at || Date.now());
    return '군단실_지시서_' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '_' + pad(d.getHours()) + pad(d.getMinutes());
  }
  function saveTxt(m) {
    download(fileBase(m) + '.txt', reportText(m));
    toast('텍스트 파일로 저장했습니다');
  }
  function saveHtml(m) {
    download(fileBase(m) + '.html', reportHTML(m), 'text/html;charset=utf-8');
    toast('HTML 파일로 저장했습니다');
  }
  function copyText(text, okMsg) {
    var done = function () { toast(okMsg || '복사했습니다'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text, done); });
    } else fallbackCopy(text, done);
  }
  function fallbackCopy(text, done) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { toast('복사하지 못했습니다 — 미리보기에서 저장해 주세요'); }
    ta.remove();
  }

  function openPreview(m) {
    state.preview = m;
    $('#toast').classList.remove('on');
    var orders = (m.orders || []).map(function (o, i) {
      return '<li><b>' + esc(o.who || '담당') + '</b> · ' + esc(o.what)
        + (o.done ? '<div class="dn">끝난 기준 · ' + esc(o.done) + '</div>' : '') + '</li>';
    }).join('');
    var turns = (m.turns || []).map(function (t) {
      return '<li><b>' + esc(t.who || nameByRole(t.role)) + '</b> <span class="dn">' + esc(t.role) + '</span>'
        + '<div class="dn">' + esc(t.say) + '</div></li>';
    }).join('');
    $('#prevDoc').innerHTML = '<div class="pagetitle">실행 지시서</div>'
      + '<div class="meta">' + esc(m.themeName || T().name) + ' · ' + esc(stamp(m.at)) + (m.demo ? ' · 맛보기(예시)' : '') + '</div>'
      + '<h3>안건</h3><p>' + esc(m.agenda || '') + '</p>'
      + '<h3>결론</h3><p>' + esc(m.conclusion || '') + '</p>'
      + (orders ? '<h3>실행 지시</h3><ol>' + orders + '</ol>' : '')
      + (turns ? '<h3>회의 요지</h3><ol>' + turns + '</ol>' : '');
    $('#prevSheet').classList.add('on');
    $('#prevSheet').setAttribute('aria-hidden', 'false');
  }
  function closeSheet(which) {
    var el = which === 'chat' ? $('#chatSheet') : $('#prevSheet');
    el.classList.remove('on'); el.setAttribute('aria-hidden', 'true');
  }

  /* ─────────────────────────── 보관함 ─────────────────────────── */
  function addToStore(m) {
    if (!m || !m.conclusion) return;
    var rec = {
      id: m.id || uid(), at: m.at || new Date().toISOString(), theme: m.theme,
      themeName: m.themeName || T().name, agenda: m.agenda, conclusion: m.conclusion,
      orders: m.orders || [], turns: m.turns || [], demo: !!m.demo
    };
    state.store = state.store.filter(function (x) { return x.id !== rec.id; });
    state.store.unshift(rec);
    state.store = state.store.slice(0, 12);
    try { lsSet(LS.store, JSON.stringify(state.store)); } catch (e) { }
    renderStore();
  }
  function renderStore() {
    var box = $('#storeList'); if (!box) return;
    $('#storeCount').textContent = state.store.length + '건';
    box.innerHTML = '';
    if (!state.store.length) {
      box.innerHTML = '<div class="empty">아직 저장된 지시서가 없습니다. 회의를 한 번 마치면 여기에 쌓입니다.</div>';
      return;
    }
    state.store.forEach(function (r) {
      var d = document.createElement('div'); d.className = 'sitem';
      var th = THEMES[r.theme] || T();
      d.innerHTML = '<span class="ic">' + (r.demo ? '◷' : '◈') + '</span>'
        + '<div class="m"><div class="t">' + esc(r.agenda || '지시서') + '</div>'
        + '<div class="d">' + esc(r.themeName || th.name) + ' · ' + esc(stamp(r.at)) + (r.demo ? ' · 맛보기' : '') + '</div></div>'
        + '<button class="go">열기</button><button class="del" aria-label="지시서 지우기">✕</button>';
      d.querySelector('.go').onclick = function () { openPreview(r); };
      d.querySelector('.del').onclick = function () {
        state.store = state.store.filter(function (x) { return x.id !== r.id; });
        try { lsSet(LS.store, JSON.stringify(state.store)); } catch (e) { }
        renderStore(); toast('지시서를 지웠습니다');
      };
      box.appendChild(d);
    });
  }

  /* ─────────────────────────── 이벤트 ─────────────────────────── */
  function bind() {
    $('#backBtn').onclick = function () {
      var ref = ''; try { ref = document.referrer || ''; } catch (e) { }
      /* 같은 사이트에서 왔으면 그 화면으로, 아니면(카톡·메일 링크) 원클릭 쇼룸으로 */
      if (ref && ref.indexOf(location.origin) === 0 && ref.indexOf(location.pathname) !== 0) location.href = ref;
      else location.href = '../';
    };
    $('#keyChip').onclick = function () {
      var c = $('#keyCard');
      c.classList.remove('min');
      c.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(function () { try { $('#keyIn').focus({ preventScroll: true }); } catch (e) { } }, 250);
    };
    $('#keySave').onclick = checkKey;
    $('#keyIn').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); checkKey(); } });
    $('#keyShow').onclick = function () {
      var i = $('#keyIn'); var show = i.type === 'password';
      i.type = show ? 'text' : 'password';
      $('#keyShow').textContent = show ? '가리기' : '보기';
    };
    $('#keyDel').onclick = function () {
      lsDel(LS.key); state.key = ''; renderKey(); toast('저장된 열쇠를 지웠습니다');
    };
    $('#demoBtn').onclick = function () {
      if (state.demoUsed) { toast('맛보기는 1회입니다 — 무료 열쇠를 넣으면 계속 쓸 수 있습니다'); return; }
      if (!($('#agenda').value || '').trim()) {
        $('#agenda').value = $('#exRow .ex') ? $('#exRow .ex').textContent : '이번 주에 무엇부터 해야 할까?';
      }
      if (state.key) { toast('열쇠가 연결되어 있습니다 — 「회의 소집」을 누르면 실제 AI가 답합니다'); return; }
      runMeeting();
    };
    $('#runBtn').onclick = runMeeting;
    $('#agenda').addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); runMeeting(); }
    });
    $('#photoIn').addEventListener('change', function (e) { addPhotos(e.target.files); e.target.value = ''; });
    $('#photoLbl').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#photoIn').click(); } });

    /* 내 얼굴 */
    var faceIn = document.createElement('input');
    faceIn.type = 'file'; faceIn.accept = 'image/*'; faceIn.hidden = true;
    document.body.appendChild(faceIn);
    $('#faceBtn').onclick = function () { faceIn.click(); };
    faceIn.addEventListener('change', function (e) {
      var f = (e.target.files || [])[0]; if (!f) return;
      fileToDataURL(f, 360, true).then(function (url) {
        if (url.length > 220000) { toast('사진이 너무 큽니다 — 다른 사진으로 해 주세요'); return; }
        state.face = url;
        if (!lsSet(LS.face, url)) toast('사진은 이 화면에만 쓰입니다(저장 공간 부족)');
        renderBoard();
        toast('내 얼굴을 대표 자리에 넣었습니다');
      }).catch(function () { toast('사진을 읽지 못했습니다'); });
      e.target.value = '';
    });

    /* 대화 */
    $('#chatSend').onclick = sendChat;
    $('#chatIn').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); sendChat(); } });
    $$('[data-close="chat"]').forEach(function (b) { b.onclick = function () { closeSheet('chat'); }; });
    $$('[data-close="prev"]').forEach(function (b) { b.onclick = function () { closeSheet('prev'); }; });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if ($('#chatSheet').classList.contains('on')) closeSheet('chat');
      else if ($('#prevSheet').classList.contains('on')) closeSheet('prev');
    });

    /* 미리보기 저장 */
    $('#prevTxt').onclick = function () { if (state.preview) saveTxt(state.preview); };
    $('#prevHtml').onclick = function () { if (state.preview) saveHtml(state.preview); };
    $('#prevPrint').onclick = function () { window.print(); };

    /* 왕국 배경 사진 — 대표님 직접 교체 */
    var bgPick = $('#bgPick'), bgIn = $('#bgIn'), bgReset = $('#bgReset');
    if (bgPick && bgIn) {
      bgPick.onclick = function () { bgIn.click(); };
      bgIn.addEventListener('change', function (e) {
        var f = e.target.files && e.target.files[0];
        e.target.value = '';
        if (!f) return;
        fileToDataURL(f, 1600, false).then(function (url) {
          var m = bgMap();
          m[state.theme] = url;
          if (!lsSet(LS.bg, JSON.stringify(m))) { toast('사진이 너무 큽니다 — 더 작은 사진으로 다시 넣어 주세요'); return; }
          applyBg();
          toast(THEMES[state.theme].name + ' 배경을 내 사진으로 바꿨습니다 (이 브라우저에만)');
        }).catch(function () { toast('사진을 읽지 못했습니다'); });
      });
    }
    if (bgReset) bgReset.onclick = function () {
      var m = bgMap();
      delete m[state.theme];
      lsSet(LS.bg, JSON.stringify(m));
      applyBg();
      toast(THEMES[state.theme].name + ' 기본 배경으로 돌렸습니다');
    };

    $('#clearAll').onclick = function (e) {
      e.preventDefault();
      if (!window.confirm('이 기기에 저장된 열쇠·얼굴 사진·지시서를 모두 지웁니다. 계속할까요?')) return;
      [LS.key, LS.face, LS.store, LS.demo, LS.bg].forEach(lsDel);
      state.key = ''; state.face = ''; state.store = []; state.demoUsed = false; state.photos = [];
      renderKey(); renderBoard(); renderStore(); renderAtts(); applyBg();
      toast('이 기기 기록을 지웠습니다');
    };
  }

  /* ─────────────────────────── 시작 ─────────────────────────── */
  function start() {
    document.documentElement.setAttribute('data-theme', state.theme);
    applyBg();
    renderThemeChips();
    renderBoard();
    renderExamples();
    renderKey();
    renderStore();
    renderAtts();
    bind();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
