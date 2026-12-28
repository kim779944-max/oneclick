// tools/listing-check.mjs — 자동매물장 올리기 전 검사 (030 · 2026-12-28)
//   node tools/listing-check.mjs                    ← 시험 글 + 서버 수신(동시 수신 포함)
//   node tools/listing-check.mjs 내보낸파일.json     ← 실제 물건까지. 이상한 것을 종류별로 세어 보여 준다
// 이 저장소는 공개다 — 실제 매물 파일·이름·번호는 여기에 넣지 않는다. 시험 글은 모두 지어낸 것이다.
import { readFileSync } from 'node:fs';
import { KTS_REALTY as R } from '../functions/api/_realty-rules.js';
import { onRequestPost } from '../functions/api/listing2.js';
let bad = 0; const ok = (n, c, got) => { if (!c) bad++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : '  → ' + JSON.stringify(got))); };
const rd = (t) => { const l = R.parseOne049(t); if (!l) return { x: R.nonListing049(t) }; const f = R.listingFields(l, t); return { price: f.price, area: f.area, kind: f.kind, deal: f.deal, want: f.want, addr: f.addr, region: f.region, month: l.monthly || 0, hold: !!f.hold }; };
const T = [
  ['망포동 상가 구합니다 보증금 5천 월 300 이하', { x: '구함' }], ['경매 물건 여주 토지 300평 최저가 1억2천', { x: '경매' }],
  ['연말 잔고 안내입니다 1억 당 두달에 250만', { x: '대출광고' }], ['故 홍길동님의 부고장입니다. 빈소 안내', { x: '부고' }],
  ['[자금계획설명] 대출 한도 30억 중 기존 대출 정리, 매도인 설득, 채무승계 후 토지 매각 4억', { x: '자금계획' }],
  ['남사읍 전 680평 평당 120', { price: '8억 1,600만', kind: '전' }], ['오포읍 창고 임대 200평 보3000 월350', { price: '보 3천만 / 월 350만' }],
  ['안중읍 상가 월세 보증금 3000에 180', { month: 1800000 }], ['대곶면 공장 45억 융자 30억 교환 가능 (아파트나 상가)', { price: '45억', kind: '공장', want: '아파트나 상가' }],
  ['천안 두정동 원룸 매매 12.5억 보증금 1.2억', { price: '12억 5천만', addr: '' }], ['화도읍 상가주택 매12 융5 보1.5 월420', { price: '12억', month: 4200000 }],
  ['남동구 빌라 301호 초급매가4.950', { price: '4,950만' }], ['운산면 가좌리 278-2번지 임야 1637평 매 2억3000만 오피스텔이나 상가와 교환', { kind: '임야', want: '오피스텔이나 상가' }],
  ['호리 562-59 대지218평 건평28평 2층주택 급매가2억3500', { area: '대지 218평, 건물 28평', kind: '주택' }], ['청북읍 공장 대지 1,200평 건평 400평 매매 28억', { kind: '공장', area: '대지 1,200평, 건물 400평' }],
  ['문산읍 대지 120평 2억 1천 신고가 1억5천', { price: '2억 1천만' }], ['풍덕천동 아파트 34평 전세 6억', { price: '전세 6억' }], ['논현동 꼬마빌딩 85억 수익률 3.5%', { price: '85억' }],
  ['구월동 상가 60평 6억5천 융자3억', { price: '6억 5천만' }], ['애월읍 과수원 1200평 9억6천 융자3억 승계', { price: '9억 6천만', kind: '과수원' }], ['검단 토지 450평 8억 다른데 돌리지 마세요', { hold: true }],
  ['동홍동 946-1번지 총 1030평 창고 매매금액 7억5천 카톡으로 명함 보내주시면 자료 드립니다', { price: '7억 5천만', area: '1030평' }],
  ['용문면 토지 개발인허가 완료 3억', { price: '3억' }], ['보라동 상가 40평 5억 월세 200 받는중', { price: '5억', deal: '매매' }],
  ['송산면 임야 3만평 평당 9만', { price: '27억' }], ['고삼면 농지 12,000평 평 6만5천', { price: '7억 8천만' }], ['오포읍 주택 매매 4억7,000', { price: '4억 7천만' }], ['매탄동 다가구 9억 5천 보 2억1천 월 420', { price: '9억 5천만', deal: '매매' }], ['이동읍 토지 매매가 750,000,000원', { price: '7억 5천만' }], ['양노리 과수원 1,870평 5억', { addr: '' }], ['대곶면 공장 대지 800평 매매 25억', { kind: '공장' }], ['남사읍 토지 8,200평 220억 (평당 268만)', { price: '220억' }], ['화성 토지 10억 이내로 찾는 손님 있습니다', { x: '구함' }],
  ['월암리 토지 1,915평 평당15만원 농협1억2천 교환', { price: '2억 8,725만' }], ['부발읍 창고 400평 매매 12억 융자 7억', { price: '12억', area: '400평' }],
];
for (const [t, e] of T) { const g = rd(t); ok(t, Object.entries(e).every(([k, v]) => g[k] === v), g); }
ok('완료 소식', R.isDone('계약완료 보개면 토지') && R.isDone('오송읍 아파트 33평 거래완료 되었습니다') && !R.isDone('거래완료시 수수료 지급'));
/* 서버 수신 — 가짜 저장소로. 느린 저장소에서 동시에 들어와도 하나도 잃지 않아야 한다 */
const mk = (d = 0) => { const m = new Map(), z = () => new Promise((r) => setTimeout(r, d)); return { m, get: async (k) => { await z(); return m.get(k) ?? null; }, put: async (k, v) => { await z(); m.set(k, v); }, list: async ({ prefix }) => ({ keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }) }; };
const send = (kv, text, sender = '가', x = {}) => onRequestPost({ request: new Request('http://x/', { method: 'POST', body: JSON.stringify({ mode: 'intake', pin: 'p', text, sender, source: 'kakao', ...x }) }), env: { MASTER_PIN: 'p', LISTING2: kv } }).then((r) => r.json());
const data = (kv) => JSON.parse(kv.m.get('l2:snapshot')).data;
{ const kv = mk(15); await Promise.all([...Array(20)].map((_, i) => send(kv, `안성시 보개면 토지 ${i + 1}00평 매매 ${i + 1}억`, '사람' + i))); await send(kv, '이천시 부발읍 창고 400평 매매 12억');
  ok('동시 20건 + 1건 = 21건', data(kv).listings.length === 21, data(kv).listings.length); ok('사람도 20명 이상', data(kv).people.length >= 20, data(kv).people.length); }
{ const kv = mk(), A = '옥천군 청산면 명티리 산23-2 임야 39347평 매매 11억8천만'; await send(kv, A, '가'); await send(kv, A, '나'); let l = data(kv).listings[0]; ok('같은 글 → 준 사람 더하기', data(kv).listings.length === 1 && l.also.length === 1, l.also);
  await send(kv, A.replace('11억8천만', '7억8천만'), '가'); l = data(kv).listings[0]; ok('값 내림 → 합치고 옛 값 남김', data(kv).listings.length === 1 && l.price === '7억 8천만' && l.priceHist[0].p === '11억 8천만', l);
  await send(kv, '계약완료 ' + A.replace('11억8천만', '7억8천만'), '가'); l = data(kv).listings[0]; ok('계약완료 → 묻기만 하고 새로 안 만듦', data(kv).listings.length === 1 && !!l.doneAsk && l.status === '유효', l);
  await send(kv, '정릉동 685-57 빌라 218평 매매 54억'); await send(kv, '정릉동 685-57 빌라 40평 매매 10억'); ok('같은 번지라도 면적이 다르면 따로', data(kv).listings.length === 3, data(kv).listings.length);
  await send(kv, '망포동 상가 구합니다 보증금 5천 월 300 이하'); ok('구합니다 → 찾는 글', data(kv).conf.wants.length === 1);
  const n = data(kv).people.length; await send(kv, '안성시 죽산면 토지 300평 매매 3억', '김아무개 010-0000-1234'); await send(kv, '안성시 죽산면 토지 500평 매매 5억', '김아무개'); ok('이름에 붙은 번호 → 한 사람으로', data(kv).people.length === n + 1 && data(kv).people.at(-1).phone === '010-0000-1234', data(kv).people.slice(n)); }
{ const kv = mk(); const r = await send(kv, '이천시 부발읍 창고 400평 매매 12억\n\n안성시 보개면 토지 850평 매매 7억'); ok('빈 줄로 나뉜 두 물건', r.split === 2 && data(kv).listings.length === 2, r); }
/* 031 — 막는 식이 세 곳(규칙·매물장·전자명함)에서 같은가 */
{ const cut = (p, a) => { const t = readFileSync(new URL(p, import.meta.url), 'utf8'); const i = t.indexOf(a) + a.length; return t.slice(i, t.indexOf('\n', i)).replace(/(?:\.test\(t\))?;\s*$/, ''); };
  const src = readFileSync(new URL('../shared/realty-rules.js', import.meta.url), 'utf8'), k = src.indexOf('function isHold030'), q = src.indexOf('return /', k) + 7, z = src.indexOf('.test(t);', q), base = src.slice(q, z);
  ok('막는 식이 매물장과 같다', cut('../listing2/v2/index.html', 'const RE_HOLD=') === base); ok('막는 식이 전자명함과 같다', cut('../bizcard/owner.js', 'var RE_HOLD = ') === base);
  for (const t of ['뿌리지 마세요', '오픈 금지', '광고 올리지 마세요', '비밀 유지', '공유 X', '다른데 돌리지 마세요', '다른 부동산에 주지 마세요', '대외비']) ok('막음: ' + t, R.isHold('안성시 토지 500평 5억 ' + t));
  for (const t of ['주차 금지 구역 아님', '광고 금지 구역 아님', '전망 좋음', '개발 허가 가능', '공유지분 토지']) ok('안 막음: ' + t, !R.isHold('안성시 토지 500평 5억 ' + t)); }
/* 031 — 서로 다른 물건은 절대 합치지 않는다 */
for (const [n, a, b] of [['번지', '사강리 12-3 토지 300평 매매 3억', '사강리 45-6 토지 300평 매매 3억'], ['동', '매탄동 현대아파트 101동 34평 매매 3억', '매탄동 현대아파트 105동 34평 매매 3억'], ['호수', '정왕동 1800-1 상가 201호 매매 3억', '정왕동 1800-1 상가 401호 매매 3억 5천']]) { const kv = mk(); await send(kv, a); await send(kv, b); ok(n + '이 다르면 두 건', data(kv).listings.length === 2, data(kv).listings.map((l) => l.title)); }
{ const kv = mk(); await send(kv, '안녕하세요\n1. 고삼면 토지 300평 3억\n2. 마장면 공장 500평 12억\n3. 가남읍 창고 200평 5억'); ok('번호 매긴 3건', data(kv).listings.length === 3, data(kv).listings.map((l) => l.title)); }
/* 675 — 실전 글 모양(번지·금액은 지어낸 것) */
{ const T675 = [
  ['고양시 일산서구 일산동 700-1 (시험아파트) 1층.112호 전용.16평 장사부.1000/120 융자.1억6천 매가.7억5천(신고동)시험면시험리토지확인바랍니다', { price: '7억 5천만', deal: '매매', kind: '아파트', area: '16평', addr: '일산동 700-1', region: '고양시 일산서구 일산동' }],
  ['고양시 일산서구 일산동 700-1 (시험아파트) 1층.112호 전용.16평 장사부.1000/120 융자.1억6천 매가.7억5천(신고동)', { price: '7억 5천만', deal: '매매' }],
  ['고양시 일산서구 일산동 700-1 (시험아파트) 1층.112호 전용.16평 장사부.1000/120 융자.1억6천 매가 7억5천(신고동)시험면시험리토지확인바랍니다', { price: '7억 5천만', deal: '매매', kind: '아파트', area: '16평' }],
  ['일산동 700-1 아파트 16평 매매 가능한가요?', { x: '문의' }], ['일산동 700-1 아파트 16평 토지확인바랍니다', { x: '문의' }],
  ['급/매 서울 광진구 시험로12 시험빌딩/대지110평/건평263평/지하1-지상4층/매가100억/오피스텔 신축시 대박예정부지', { kind: '빌딩', price: '100억', area: '대지 110평, 건물 263평', deal: '매매' }],
  ['시행물건 전달~ 서울 동작구 대방동 900-1외 대지 약 3,900평 ●토지대금1,400억원 ●토지작업비50억원 아파트 시행', { price: '1,400억', kind: '토지', deal: '', area: '3,900평' }],
  ['수원시 인계동 오피스텔 12평 매매 1억5천', { kind: '오피스텔', price: '1억 5천만' }], ['대지 300평 토지작업비 50억', { price: '' }]];
  for (const [t, e] of T675) { const g = rd(t); ok('675 ' + t.slice(0, 40), Object.entries(e).every(([k, v]) => g[k] === v), g); } }
/* 675 — 화면 저장이 동시에 와도 하나도 잃지 않는다. 진짜 저장소처럼: 0~50ms 무작위 지연 · 같은 칸 1초 안 연속 쓰기 거부(429) · 목록은 늦게 보임 */
{ const { makeToken } = await import('../functions/api/_master-token.js'), tok = (await makeToken('p', 'all')).token;
  const { onRequestPost: POST } = process.env.L2_SERVER ? await import(process.env.L2_SERVER) : { onRequestPost };
  const kvR = (strict) => { const m = new Map(), last = new Map(), born = new Map(), z = () => new Promise((r) => setTimeout(r, Math.random() * 50));
    return { m, get: async (k) => { await z(); const v = m.get(k) ?? null; await z(); return v; }, put: async (k, v) => { await z(); if (strict && Date.now() - (last.get(k) || 0) < 1000) throw new Error('KV PUT failed: 429 Too Many Requests'); last.set(k, Date.now()); if (!m.has(k)) born.set(k, Date.now()); m.set(k, v); await z(); }, delete: async (k) => { m.delete(k); },
      list: async ({ prefix }) => { await z(); return { keys: [...m.keys()].filter((k) => k.startsWith(prefix) && Date.now() - (born.get(k) || 0) > 200).map((name) => ({ name })), list_complete: true }; } }; };
  const call = (kv, b) => POST({ request: new Request('http://x/', { method: 'POST', headers: { 'x-kts-master': tok }, body: JSON.stringify(b) }), env: { MASTER_PIN: 'p', LISTING2: kv } }).then(async (r) => ({ st: r.status, ...(await r.json()) }));
  const seed = async (kv) => { const li = (i) => ({ _id: 'test-l' + i, title: '시험 ' + i, price: '평당 85만', features: '계획관리', area: '1200평', createdAt: i }); const d = { listings: [1, 2, 3, 4, 5].map(li), people: [], links: [], matches: [], conf: {} }; kv.m.set('l2:snapshot', JSON.stringify({ rev: 109, savedAt: 1, tag: 't0', data: d })); };
  /* 화면이 하는 대로: 409 면 받은 최신 위에 내가 고친 칸만 얹어 다시 저장 */
  const edit = async (kv, base, fn) => { let b = base, log = []; for (let i = 0; i < 6; i++) { const data = JSON.parse(JSON.stringify(b.data)); fn(data); const r = await call(kv, { mode: 'save', baseRev: b.rev, baseTag: b.tag, data }); log.push(r); if (r.ok) return { ok: true, log }; if (r.code !== 'stale') return { ok: false, log }; b = r; } return { ok: false, log }; };
  const at = (d, id) => d.listings.find((x) => x._id === id) || {};
  const N = +process.env.L2_N || 100, only = process.env.L2_ONLY, run = async (name, one) => { if (only && !name.includes(only)) return; const rs = []; for (let i = 0; i < N; i += 25) rs.push(...await Promise.all([...Array(Math.min(25, N - i))].map(() => one()))); const badN = rs.filter((x) => x !== true); ok(`675 ${name} ${N}회 유실 0`, !badN.length, { 유실: badN.length, 예: badN[0] }); };
  for (const strict of [false, true]) { const tg = strict ? ' (1초 한도)' : '';
    await run('동시 저장 가격+메모' + tg, async () => { const kv = kvR(strict); await seed(kv); const b = await call(kv, { mode: 'load' });
      const [p, q] = await Promise.all([edit(kv, b, (d) => { at(d, 'test-l1').price = '평당 90만'; }), edit(kv, b, (d) => { at(d, 'test-l1').features = '메모 고침'; })]);
      const f = at(data(kv), 'test-l1'), a = p.log.at(-1), c = q.log.at(-1); if (!(p.ok && q.ok && f.price === '평당 90만' && f.features === '메모 고침')) return { p: p.ok, q: q.ok, f };
      return a.rev === c.rev && a.tag !== c.tag ? { 같은번호_다른내용: a.rev } : true; }); }
  await run('동시 5건 저장', async () => { const kv = kvR(true); await seed(kv); const b = await call(kv, { mode: 'load' }); const rs = await Promise.all([1, 2, 3, 4, 5].map((i) => edit(kv, b, (d) => { at(d, 'test-l' + i).price = i + '억'; }))); const d = data(kv); const lost = [1, 2, 3, 4, 5].filter((i) => rs[i - 1].ok && at(d, 'test-l' + i).price !== i + '억'); return lost.length || rs.some((r) => !r.ok) ? { lost, ok: rs.map((r) => r.ok) } : true; });
  await run('저장+받은 글 동시', async () => { const kv = kvR(true); await seed(kv); const b = await call(kv, { mode: 'load' }); const [p, r] = await Promise.all([edit(kv, b, (d) => { at(d, 'test-l1').price = '평당 90만'; }), send(kv, '이천시 부발읍 창고 400평 매매 12억')]); const d = data(kv); return p.ok && r.ok && at(d, 'test-l1').price === '평당 90만' && d.listings.length === 6 ? true : { p: p.ok, r, n: d.listings.length }; });
  /* 같은 칸: 마지막 값은 하나, '저장됨'을 받은 쪽 가운데 하나이고, 진 쪽은 409 나 최신 자료를 받는다 */
  await run('같은 칸 동시 저장', async () => { const kv = kvR(true); await seed(kv); const b = await call(kv, { mode: 'load' }); const one = (v) => call(kv, { mode: 'save', baseRev: b.rev, baseTag: b.tag, data: { ...b.data, listings: b.data.listings.map((x) => (x._id === 'test-l1' ? { ...x, price: v } : x)) } }); const rs = await Promise.all([one('1억'), one('2억')]), f = at(data(kv), 'test-l1').price, w = f === '1억' ? 0 : f === '2억' ? 1 : -1; if (w < 0 || !rs[w].ok) return { f, st: rs.map((x) => x.st) }; const l = rs[1 - w]; return (l.st === 409 && at(l.data, 'test-l1').price === f) ? true : (l.ok ? { 진쪽이_저장됨: true, f } : { st: l.st }); });
  /* 같은 수정 기록을 두 번 합쳐도 같다 · 응답 모양 · 막음 */
  { const kv = kvR(false); await seed(kv); const b = await call(kv, { mode: 'load' }); ok('675 load 응답 모양', ['ok', 'rev', 'savedAt', 'tag', 'data', 'hb'].every((k) => k in b), Object.keys(b));
    const r = await edit(kv, b, (d) => { at(d, 'test-l1').price = '3억'; d.listings.push({ _id: 'test-l9', title: '새것', raw: '토지 5억 돌리지 마세요', hold: true }); d.conf.seen = ['test-l1']; }); const s = r.log[0]; ok('675 save 응답 모양', s.ok && ['rev', 'savedAt', 'tag'].every((k) => k in s) && s.st === 200, s);
    const before = data(kv), snap = JSON.parse(kv.m.get('l2:snapshot')); snap.data.conf.inDone = []; kv.m.set('l2:snapshot', JSON.stringify(snap)); await new Promise((z) => setTimeout(z, 250)); await call(kv, { mode: 'load', fresh: true }); const after = data(kv); delete before.conf.inDone; delete after.conf.inDone; ok('675 같은 기록 두 번 합쳐도 같다', JSON.stringify(before) === JSON.stringify(after), after); ok('675 막음 유지', at(after, 'test-l9').hold === true);
    const old = await call(kv, { mode: 'save', baseRev: 1, data: before }); ok('675 409 응답 모양', old.st === 409 && old.code === 'stale' && old.ok === false && ['rev', 'savedAt', 'tag', 'data'].every((k) => k in old), Object.keys(old)); }
  /* 저장이 계속 막히면 '저장됨'이라고 하지 않는다 */
  { const kv = kvR(false); await seed(kv); const b = await call(kv, { mode: 'load' }), put = kv.put; kv.put = async (k, v) => { if (k === 'l2:snapshot') throw new Error('429'); return put(k, v); }; const r = await call(kv, { mode: 'save', baseRev: b.rev, baseTag: b.tag, data: { ...b.data, conf: { x: 1 } } }); ok('675 못 썼으면 저장됨이라 하지 않음', r.ok === false && r.st === 409, r); }
}
/* 실제 자료 */
if (process.argv[2]) { let d = JSON.parse(readFileSync(process.argv[2], 'utf8')); d = d.data || d; const L = d.listings.filter((l) => l.status !== '숨김' && l.status !== '완료' && l.tier !== '버림'), c = {}, add = (k, l) => (c[k] ||= []).push(l._id.slice(-6));
  for (const l of L) { if (/\d\s*(?:억|천만)/.test(l.addr || '')) add('주소 칸에 금액', l); if (!l.price) add('가격 없음', l); if (/아파트|오피스텔|빌라/.test(l.type || '') && parseFloat(String(l.area).replace(/[^\d.]/g, '')) > 300) add('종류와 면적이 안 맞음', l); if (/보증금|월\s/.test(l.price || '') && l.deal === '매매') add('매매인데 가격이 임대 조건', l); if (!l.from) add('준 사람 없음', l);
    if (l.raw && /문자|카톡/.test(l.src || '')) { const g = rd(l.raw); if (g.x) add('매물이 아닌 글(' + g.x + ')', l); else if (g.want && l.kind && g.want.includes(l.kind) && l.kind !== g.kind) add('받고 싶은 물건을 종류로 적음', l); } }
  console.log('\n실제 물건 ' + L.length + '건'); for (const [k, v] of Object.entries(c).sort((a, b) => b[1].length - a[1].length)) console.log('  ' + k + ' ' + v.length + '건: ' + v.slice(0, 12).join(' ')); }
console.log(bad ? `\n실패 ${bad}건 — 올리지 마세요` : '\n모두 통과'); process.exit(bad ? 1 : 0);
