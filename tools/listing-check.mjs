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
/* 실제 자료 */
if (process.argv[2]) { let d = JSON.parse(readFileSync(process.argv[2], 'utf8')); d = d.data || d; const L = d.listings.filter((l) => l.status !== '숨김' && l.status !== '완료' && l.tier !== '버림'), c = {}, add = (k, l) => (c[k] ||= []).push(l._id.slice(-6));
  for (const l of L) { if (/\d\s*(?:억|천만)/.test(l.addr || '')) add('주소 칸에 금액', l); if (!l.price) add('가격 없음', l); if (/아파트|오피스텔|빌라/.test(l.type || '') && parseFloat(String(l.area).replace(/[^\d.]/g, '')) > 300) add('종류와 면적이 안 맞음', l); if (/보증금|월\s/.test(l.price || '') && l.deal === '매매') add('매매인데 가격이 임대 조건', l); if (!l.from) add('준 사람 없음', l);
    if (l.raw && /문자|카톡/.test(l.src || '')) { const g = rd(l.raw); if (g.x) add('매물이 아닌 글(' + g.x + ')', l); else if (g.want && l.kind && g.want.includes(l.kind) && l.kind !== g.kind) add('받고 싶은 물건을 종류로 적음', l); } }
  console.log('\n실제 물건 ' + L.length + '건'); for (const [k, v] of Object.entries(c).sort((a, b) => b[1].length - a[1].length)) console.log('  ' + k + ' ' + v.length + '건: ' + v.slice(0, 12).join(' ')); }
console.log(bad ? `\n실패 ${bad}건 — 올리지 마세요` : '\n모두 통과'); process.exit(bad ? 1 : 0);
