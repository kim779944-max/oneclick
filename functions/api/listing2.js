/**
 * KTS 원클릭 — 통합 매물장 서버 (048 · 2026-12-20)
 * GET  /api/listing2 → {ok, ready:{kv,pin,ai}}   ← 값은 절대 내보내지 않고 준비 여부만
 * POST /api/listing2 {mode:'load'|'save'|'sent'|'ai'|'intake', …}  · 머리글 x-kts-master: /api/master 가 준 토큰
 *   intake(050 · 2026-12-21): MacroDroid 1회 전송 — {mode:'intake', pin, source:'sms'|'kakao', sender, phone, text}
 *     이 모드만 x-kts-pin 헤더·본문 pin(MASTER_PIN)으로도 들어온다. 다른 모드 인증·저장 규칙은 그대로.
 * 저장: KV 한 칸(l2:snapshot = {rev, savedAt, data}) — 사람 이름·연락처는 여기에만 있고 저장소에는 없다.
 * 환경변수: MASTER_PIN · GEMINI_API_KEY · GEMINI_MODEL(선택) / KV: LISTING2 → BUYER_KV → QUOTA 순
 * KV 는 다른 지역에 퍼지는 데 최대 60초가 걸린다 — rev 로 늦은 저장을 막지만 완전한 동시 편집용은 아니다.
 */
import { KTS_REALTY as R } from './_realty-rules.js';
import { tokenScope, same } from './_master-token.js';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, x-kts-master, x-kts-pin' };
const out = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json;charset=UTF-8', 'Cache-Control': 'no-store' } });
const KEY = 'l2:snapshot', MAX = 20 * 1024 * 1024, COLS = ['listings', 'people', 'links', 'matches'];
const store = (env) => env.LISTING2 || env.BUYER_KV || env.QUOTA || null;
const empty = () => ({ listings: [], people: [], links: [], matches: [], conf: {} });

/* ── AI 호출 분당 20회(이 인스턴스 메모리) ── */
const HITS = new Map();
function limited(ip) {
  const w = Math.floor(Date.now() / 60000), k = ip + ':' + w, n = (HITS.get(k) || 0) + 1;
  HITS.set(k, n);
  if (HITS.size > 5000) for (const key of HITS.keys()) if (!key.endsWith(':' + w)) HITS.delete(key);
  return n > 20;
}

/* ── 저장 칸 ── */
async function read(kv) {
  const v = await kv.get(KEY);
  if (!v) return { rev: 0, savedAt: 0, tag: '', data: null };
  const j = JSON.parse(v);   /* 깨졌으면 여기서 던진다 — 빈 값으로 덮어쓰지 않게 */
  return { rev: +j.rev || 0, savedAt: +j.savedAt || 0, tag: j.tag || String(j.savedAt || ''), data: j.data || null };
}
async function write(kv, rev, data) {
  const savedAt = Date.now();
  /* tag — 두 기기가 같은 rev 를 동시에 쓰면 번호는 같아도 내용이 다르다. 도장으로 구별한다 */
  const tag = savedAt.toString(36) + Math.random().toString(36).slice(2, 8);
  await kv.put(KEY, JSON.stringify({ rev, savedAt, tag, data }));
  return { ok: true, rev, savedAt, tag };
}

/* ── intake(050 · 2026-12-21) — MacroDroid 가 보낸 문자·카톡 1건을 매물장에 바로 넣는다 ──
   POST {mode:'intake', pin, source:'sms'|'kakao', sender, phone, text}
   · 인증: 기존 토큰(x-kts-master / 본문 token) 그대로, 이 모드만 x-kts-pin 헤더·본문 pin 도 허용
   · key = md5(한글·숫자만 남긴 원문) 앞 16자 / fp = 'F' + md5(거래|종류|지역|가격|면적) 앞 16자
     (면적·가격이 없거나 단서가 2개 미만이면 fp = key) — 기존 107건을 만든 식과 같은 값
   · crypto.subtle 에 MD5 가 없어(Workers) 순수 JS MD5 를 쓴다
   · 비매물(parseOne049 null)·중복(fp 또는 key 같음)이면 KV 를 건드리지 않고 skipped 로 돌려준다 */
const clip = (v, n) => String(v == null ? '' : v).slice(0, n);
function md5hex(str) {
  const bytes = new TextEncoder().encode(String(str));
  const S = [7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
  const K = new Uint32Array(64);
  for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0;
  const len = bytes.length, padLen = (((len + 8) >> 6) + 1) << 6;
  const buf = new Uint8Array(padLen); buf.set(bytes); buf[len] = 0x80;
  const dv = new DataView(buf.buffer), bits = len * 8;
  dv.setUint32(padLen - 8, bits >>> 0, true); dv.setUint32(padLen - 4, Math.floor(bits / 4294967296), true);
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  const M = new Uint32Array(16);
  for (let off = 0; off < padLen; off += 64) {
    for (let i = 0; i < 16; i++) M[i] = dv.getUint32(off + i * 4, true);
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F, g;
      if (i < 16) { F = (B & C) | (~B & D); g = i; }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      F = (F + A + K[i] + M[g]) >>> 0;
      A = D; D = C; C = B;
      B = (B + ((F << S[i]) | (F >>> (32 - S[i])))) >>> 0;
    }
    a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
  }
  const hx = (n) => [0, 8, 16, 24].map((sh) => ((n >>> sh) & 0xff).toString(16).padStart(2, '0')).join('');
  return hx(a0) + hx(b0) + hx(c0) + hx(d0);
}
const fpKey = (text) => md5hex(String(text || '').replace(/[^가-힣0-9]/g, '')).slice(0, 16);
function fpOfFields(f, key) {
  const kind = f.kind || '';
  const region = String(f.region || '').replace(/\s/g, '');
  const price = String(f.price || '').replace(/\s/g, '');
  const area = String(f.area || '').replace(/\s/g, '');
  let n = 0; if (kind) n++; if (region) n++; if (price) n++; if (area) n++;
  if (n < 2 || (!price && !area)) return key;
  return 'F' + md5hex((f.deal || '') + '|' + kind + '|' + region + '|' + price + '|' + area).slice(0, 16);
}
async function sha1hex(s) {
  const d = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(String(s)));
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
const kstTime = (t) => new Date(t + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' ');
function fmtPhone(v, digits) {
  const d = digits == null ? String(v || '').replace(/\D/g, '') : digits;
  if (d.length === 11) return d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7);
  if (d.length === 10) return d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6);
  if (d.length === 8) return d.slice(0, 4) + '-' + d.slice(4);
  return String(v || '').trim();
}
/* 입금가 — 업자끼리 '최소 이만큼은 지켜 달라'는 하한선. 은행 입금 알림도 아니고 매매가도 아니다. 따로 floor 에 받고, 밖으로 나가는 글(특징)에서는 뺀다 */
const RE_FLOOR = /(?:급\s*[!！]*\s*)?입금\s*가?\s*[:：]?\s*((?:평당\s*)?(?:[\d,.]+\s*억(?:\s*[\d,.]+\s*(?:천\s*만|백\s*만|천|만)?)?|[\d,.]+\s*(?:천\s*만|만)|\d{1,3}(?:,\d{3}){2,}|\d{7,}))(?:\s*원)?(?:\s*이상)?(?!\s*(?:%|프로|퍼센트))/g;
const BANKISH = /잔액|Web발신|(?:은행|뱅크|농협|신협|새마을금고)\s*(?:입금|출금|\])/;
function floorsOf(text) { const t = String(text || ''); return BANKISH.test(t) ? [] : [...t.matchAll(RE_FLOOR)].map((m) => m[1].replace(/\s+/g, ' ').trim()); }
const noFloor = (v) => String(v || '').replace(RE_FLOOR, ' ').replace(/\(\s*\)/g, ' ').replace(/\s{2,}/g, ' ').trim();
/* 특징 글도 입금가를 뺀 글에서 만든다 — 안 그러면 입금가가 '매매가 9억에 나왔습니다'로 새어 나간다 */
/* 특징은 손님께 나가는 글에 쓰인다 — 번지를 지우고 동·리까지만 남긴다 (listing2/v2 의 noJibun 과 같은 식) */
const noJibun = (v) => String(v || '').replace(/((?!(?:진입|접도|통행|인접)?도?로\s)(?:[가-힣0-9]+(?:동|리|로|길)|[가-힣]*\d가))\s*(?:산\s*)?\d+(?:-\d+)?(?:\s*번*지?외?)?(?=[\s,.]|$)(?!\s*(?:m|M|미터|차선|평|㎡|억|만|천))/g, '$1').replace(/\s{2,}/g, ' ').trim();
function featOf(text, l) { let x = l; if (floorsOf(text).length) { try { x = R.parseOne049(noFloor(text)) || {}; } catch (_) { x = {}; } } return clip(noJibun(noFloor(x.summaryText || x.summary || '')), 200); }
/* 매매가는 입금가를 뺀 글에서 다시 읽는다 */
function saleOnly(text, was) { if (!floorsOf(text).length) return was; try { const t = noFloor(text), l = R.parseOne049(t); return l ? R.listingFields(l, t).price || '' : ''; } catch (_) { return ''; } }

/* 보낸 사람을 people 에 잇는다: 번호(있으면) → 이름 순으로 찾고, 없으면 만든다. 사람 스키마는 listing2 와 같다 */
async function linkPerson(people, sender, phone, ch, now) {
  /* 알림 제목에는 안 보이는 방향 글자가 붙어 온다 — 떼지 않으면 같은 사람이 둘로 갈린다 */
  let nm = clip(sender == null ? '' : String(sender).replace(/[\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g, '').trim(), 60);
  /* 030 — '홍길동 010 1234 5678'처럼 이름에 번호가 붙어 오면 번호는 연락처로 옮긴다. 합친 사람은 옛 이름(aka)으로도 찾는다 */
  const nm0 = nm, inNm = nm.match(/01\d[-.\s]?\d{3,4}[-.\s]?\d{4}/);
  const digits = String(phone || (inNm ? inNm[0] : '')).replace(/\D/g, '');
  if (inNm) { nm = nm.replace(inNm[0], ' ').replace(/\s+/g, ' ').trim(); if (!phone) phone = inNm[0]; }
  if (!digits && !nm) return '';
  let p = null;
  if (digits) p = people.find((x) => x && String(x.phone || '').replace(/\D/g, '') === digits) || null;
  /* 이름이 같아도 번호가 서로 다르면 다른 사람이다 */
  if (!p && nm) p = people.find((x) => x && (String(x.name || '').trim() === nm || String(x.name || '').trim() === nm0 || (Array.isArray(x.aka) && (x.aka.includes(nm0) || x.aka.includes(nm)))) && !(digits && String(x.phone || '').replace(/\D/g, '') && String(x.phone || '').replace(/\D/g, '') !== digits)) || null;
  if (p) {
    if (nm && (!p.name || /^[\d\s\-()]+$/.test(String(p.name)))) p.name = nm;
    if (digits && !String(p.phone || '').replace(/\D/g, '')) p.phone = fmtPhone(phone, digits);
    if (!p.ch) p.ch = ch;
    return p._id || '';
  }
  const id = 'imp-p-' + (await sha1hex(digits ? digits : 'n:' + nm)).slice(0, 10);
  const person = { _id: id, name: nm || fmtPhone(phone, digits), hon: '', role: '업자', ch, want: '', phone: digits ? fmtPhone(phone, digits) : '', ok: false, okAt: 0, auto: false, createdAt: now };
  people.push(person);
  return id;
}
/* 수신 불빛 — 길(문자·카톡·인터넷)마다 마지막으로 무엇이든 들어온 때. 매물이 아니거나 겹쳐서 버린 글도 '들어온 것'이다. 자료(rev)와 따로 두어 충돌을 만들지 않는다 */
const HB = 'l2:hb', srcOfB = (b) => (b.source === 'kakao' ? '카톡' : ['web', 'internet', 'cafe', 'band'].includes(b.source) ? '인터넷' : '문자');
async function hbRead(kv) { try { const h = JSON.parse((await kv.get(HB)) || '{}'); return h && typeof h === 'object' ? h : {}; } catch (_) { return {}; } }
async function hbMark(kv, b, added) {
  try {
    const h = await hbRead(kv), k = srcOfB(b), now = Date.now(), was = h[k] || {};
    if (!added && now - (was.at || 0) < 60000) return;   /* 글이 몰릴 때 저장을 아낀다 */
    h[k] = { at: now, add: added ? now : was.add || 0 }; await kv.put(HB, JSON.stringify(h));
  } catch (_) { /* 불빛 때문에 매물 받기가 실패하면 안 된다 */ }
}
/* ── 030 (2026-12-28) — 받은 글을 한 건씩 따로 적어 둔 뒤 합친다 ──
   전에는 글이 동시에 오면 서로 '통째로 읽고 통째로 쓰기'를 해서 먼저 온 것이 사라졌다(5건 중 1건만 남음).
   이제 글마다 자기 칸(l2:in:…)에 먼저 적고, 매물장에 합친 글의 번호를 매물장 자료 안(conf.inDone)에 같이 적는다.
   누가 매물장을 덮어써 물건이 사라지면 번호도 같이 사라지므로, 다음에 합칠 때 다시 들어온다. 칸은 3일 뒤 저절로 지워진다 */
const INP = 'l2:in:', IN_TTL = 3 * 86400;
let lastId = 0; const newId = () => { lastId = Math.max(lastId + 1, Date.now()); return lastId + '-' + Math.random().toString(36).slice(2, 8); };
const num1 = (v) => { const m = String(v || '').replace(/,/g, '').match(/\d+(?:\.\d+)?/); return m ? +m[0] : 0; };
const lotOf = (l) => { const m = String(l.addr || '').match(/([가-힣0-9]*[가-힣](?:동|리|가|로|길))\s*(산\s*)?(\d+(?:-\d+)?)(?![\d억천만])/); return m ? m[1].replace(/^.*(?:시|군|구|읍|면)(?=[가-힣]{1,6}(?:동|리)$)/, '') + (m[2] ? '산' : '') + m[3] : ''; };
const cityOf = (l) => (String(l.region || '') + ' ' + String(l.addr || '')).match(/[가-힣]{2,4}(?=시|군)/g) || [];
/* 031 — 같은 물건인가. 번지·동호수·면적이 어긋나면 무조건 다른 물건이다. 모르면 '다른 물건'으로 둔다 — 잘못 합쳐 하나를 잃는 것보다 둘로 남는 것이 낫다 */
const gram = (v) => { const t = String(v || '').replace(/[^가-힣0-9]/g, ''), o = new Set(); for (let i = 0; i + 1 < t.length; i++) o.add(t.slice(i, i + 2)); return o; };
const alike = (a, b) => { const x = gram(a), y = gram(b); if (!x.size || !y.size) return 0; let n = 0; for (const g of x) if (y.has(g)) n++; return 2 * n / (x.size + y.size); };
const rentD = (d) => d === '임대' || d === '월세' || d === '전세';
function sameThing(l, f, from, text) {
  const a = lotOf(l), b = lotOf(f); if ((a || b) && a !== b) return false;
  const ca = cityOf(l), cb = cityOf(f); if (ca.length && cb.length && !ca.some((x) => cb.includes(x))) return false;
  const ua = R.unitOf((l.raw || '') || l.title), ub = R.unitOf(text); if (ua !== ub) return false;
  const na = num1(l.area), nb = num1(f.area); if (na && nb && Math.abs(na - nb) >= 0.5) return false;
  if (rentD(l.deal) !== rentD(f.deal)) return false;
  const near = alike(l.raw, text);
  if (a) return na && nb ? (!l.type || !f.type || l.type === f.type || near >= 0.6) : (from && l.from === from ? near >= 0.5 : near >= 0.75);
  /* 번지가 없으면 글이 거의 같을 때만 */
  return (l.type || '') === (f.type || '') && near >= (from && l.from === from ? 0.8 : 0.9);
}
const deadL = (l) => l.status === '숨김' || l.status === '완료' || l.tier === '버림';
/* 글 1건을 자료(data)에 합친다. 저장은 하지 않는다 */
async function applyIntake(data, b, now) {
  const text = b.text, srcLabel = srcOfB(b), key = fpKey(text), conf = data.conf, listings = data.listings, people = data.people;
  if (b.want) {   /* 「구합니다」 — 버리지 않고 찾는 글로 모은다 */
    const W = Array.isArray(conf.wants) ? conf.wants : [];
    if (W.some((x) => x && x.key === key)) return { ok: true, skipped: true, reason: 'duplicate' };
    const from = await linkPerson(people, b.sender, b.phone, srcLabel, now);
    conf.wants = [{ _id: 'w-' + key, key, text: text.slice(0, 800), from, src: srcLabel, at: now }, ...W].slice(0, 200);
    return { ok: true, added: false, want: true };
  }
  const ask = async (kind) => {   /* 어느 물건 얘기인지 모르는 소식 — 버리지 않고 사장님께 묻는다 */
    const A = Array.isArray(conf.asks) ? conf.asks : [], from = await linkPerson(people, b.sender, b.phone, srcLabel, now);
    if (!A.some((x) => x && x.key === key)) conf.asks = [{ _id: 'a-' + key, key, kind, text: text.slice(0, 400), from, src: srcLabel, at: now }, ...A].slice(0, 100);
    return { ok: true, skipped: true, reason: kind, asked: true };
  };
  const hold = !!R.isHold(text), isDone = !!R.isDone(text), l = R.parseOne049(text), f = l ? R.listingFields(l, text) : {};
  if (b.ask && !(f.addr || f.area || f.price)) return ask(b.ask);
  const fp = fpOfFields(f, key);
  f.price = saleOnly(text, f.price);
  const wasHold = (x) => x.hold === true || (x.hold == null && !!R.isHold(x.raw));
  const from0 = String(b.sender || '') || b.phone ? await linkPerson(people, b.sender, b.phone, srcLabel, now) : '', from = from0, floor = clip(floorsOf(text)[0] || '', 60);
  if (isDone) {   /* 끝났다는 소식 — 저절로 완료로 바꾸지 않고 묻는다. 번지가 적혀 있으면 번지가 같은 물건에만 붙인다 */
    const lots = R.lotNums(text), hit = listings.map((x, i) => [x, i]).filter(([x]) => x && !deadL(x)).filter(([x]) => {
      if (lots.length) { const a = lotOf(x); return a && lots.some((n) => a.endsWith(n) && !/\d$/.test(a.slice(0, a.length - n.length))) && (!lotOf(f) || lotOf(f) === a) && (!R.unitOf(text) || R.unitOf(text) === R.unitOf(x.raw || x.title)); }
      return f.region && x.region && (x.region.includes(f.region.split(' ').pop()) || f.region.includes(x.region.split(' ').pop())) && num1(f.area) && num1(x.area) === num1(f.area) && (!f.type || !x.type || x.type === f.type); });
    if (hit.length !== 1) return ask('done');
    const [x, i] = hit[0]; listings[i] = { ...x, doneAsk: now, doneText: text.slice(0, 200) };
    return { ok: true, skipped: true, reason: 'done', asked: x.title };
  }
  /* 같은 글이거나 같은 물건 */
  let j = listings.findIndex((x) => x && x.key === key);
  if (j < 0) j = listings.findIndex((x) => x && !deadL(x) && sameThing(x, f, from, text));
  if (j < 0) { const d = listings.find((x) => x && deadL(x) && sameThing(x, f, from, text) && R.wonNum(String(x.price || '')) === R.wonNum(String(f.price || ''))); if (d) return { ok: true, skipped: true, reason: 'duplicate' }; }
  if (j >= 0) {
    const x = listings[j]; if (deadL(x)) return { ok: true, skipped: true, reason: 'duplicate' };
    const also = Array.isArray(x.also) ? x.also : [], up = { ...x, checkedAt: now }, newG = from && x.from && from !== x.from && !also.includes(from);
    if (newG) up.also = [...also, from]; if (from && !x.from) up.from = from;
    if (floor && floor !== x.floor) up.floor = floor;
    for (const k of ['region', 'addr', 'area', 'type', 'deal', 'kind']) if (!x[k] && f[k]) up[k] = clip(f[k], 80);
    /* 막음은 글이 바뀌어도 이어진다. 풀어 둔 물건도 '돌리지 말라'가 다시 오면 다시 막는다 */
    if (hold || wasHold(x)) up.hold = true;
    const wn = (v) => R.wonNum(String(v || '').replace(/\s/g, '')) || 0, ch = f.price && wn(f.price) !== wn(x.price);
    const real = ch || newG || (from && !x.from) || (floor && floor !== x.floor) || (up.hold && x.hold !== true) || ['region', 'addr', 'area', 'type', 'deal', 'kind'].some((k) => up[k] !== x[k]);
    /* 단톡방에서 같은 글이 연달아 올 때마다 통째로 저장하지 않는다 */
    if (!real && now - (+x.checkedAt || 0) < 6 * 3600e3) return { ok: true, skipped: true, reason: 'duplicate', same: true };
    if (ch) {
      up.raw = text.slice(0, 1500); up.key = key; up.fp = fp;
      up.price = clip(f.price, 60); up.priceHist = [...(x.priceHist || []), { p: x.price, at: x.checkedAt || x.createdAt }].slice(-10); up.priceNew = now;
      if (x.price && String(x.title).includes(x.price)) up.title = String(x.title).split(x.price).join(up.price);
      if (x.features && x.price) up.features = up.info = featOf(text, l);
      if (x.tier === '두고') up.tier = '';
      if (Array.isArray(conf.seen)) conf.seen = conf.seen.filter((id) => id !== x._id);
      for (const m of data.matches) if (m && m.lid === x._id && (m.status === '대기' || m.status === '예약')) { m.status = '대기'; m.why = '가격 변동 — 문구 확인'; }
    } else up.again = (+x.again || 0) + 1;
    listings[j] = up; if (ch) { listings.splice(j, 1); listings.unshift(up); }
    return ch ? { ok: true, added: false, merged: true, priceChanged: true, title: up.title } : { ok: true, skipped: true, reason: 'duplicate', refreshed: true };
  }
  const features = featOf(text, l);
  const listing = {
    _id: 'imp-' + fp,
    title: clip(f.title, 120), region: clip(f.region, 60), addr: clip(f.addr, 80),
    type: clip(f.type, 30), deal: clip(f.deal, 20), price: clip(f.price, 60), floor, area: clip(f.area, 60),
    features, url: /^https:\/\//.test(f.url || '') ? clip(f.url, 400) : '', score: 0, reason: '',
    from, also: [], verdict: '', status: '유효', raw: text.slice(0, 1500), createdAt: now, checkedAt: now,
    fp, key, src: srcLabel, kind: clip(f.kind, 30), zone: clip(l.zone, 30), info: features, time: kstTime(now),
    ...(f.want ? { wantX: clip(f.want, 60) } : {}), ...(hold ? { hold: true } : {}), ...(l.warn && l.warn.length ? { warn: l.warn.filter((w) => /확인/.test(w)).slice(0, 3).map((w) => clip(w, 80)) } : {}),
  };
  if (listings.some((x) => x && x._id === listing._id)) listing._id += '-' + now.toString(36);
  listings.unshift(listing);
  return { ok: true, added: true, title: listing.title };
}
const full = (d) => { d = d || {}; const A = (v) => (Array.isArray(v) ? v.slice() : []); return { listings: A(d.listings), people: A(d.people), links: A(d.links), matches: A(d.matches).map((m) => ({ ...m })), conf: d.conf && typeof d.conf === 'object' ? { ...d.conf } : {} }; };
/* 675 — 저장소(KV)에는 '내가 읽은 뒤 안 바뀌었을 때만 쓰기'가 없다. 그래서
   ① 쓰기 직전에 다시 읽어 그 위에 합치고 ② 쓴 뒤 잠깐 기다렸다 다시 읽어 내 것이 들어 있는지 확인하고 ③ 없으면 최신 위에 다시 합친다.
   같은 칸 쓰기는 1초에 한 번(공식 한도)이라 막히면 1초 넘게 쉰다. 끝내 확인하지 못하면 '저장됨'이라고 하지 않는다 */
const TRY = 5, zz = (ms) => new Promise((r) => setTimeout(r, ms)), jit = (a, b) => a + Math.random() * (b - a);
const doneOf = (d) => (d && d.conf && Array.isArray(d.conf.inDone) ? d.conf.inDone : []);
const tOf = (id) => +id.split('-')[0] || 0, order = (a, b) => tOf(a) - tOf(b) || (a < b ? -1 : 1);
/* 적어 둔 글 names(번호 → 내용, 모르면 null)를 cur 에 합친 새 자료를 만든다. 저장은 하지 않는다. 같은 것을 두 번 합쳐도 결과가 같다 */
async function merge(kv, cur, names, own, once) {
  const data = full(cur.data), had = new Set(doneOf(data)), old = Date.now() - 4 * 86400e3;
  const todo = [...names.keys()].filter((id) => !had.has(id) && tOf(id) > old).sort(order);
  if (!todo.length) return { none: true, res: {} };
  /* 늦게 발견한 옛 수정이 그 뒤의 수정을 덮지 않게, 그보다 나중 수정(…p)은 차례대로 한 번 더 얹는다 */
  const run = [...todo, ...[...names.keys()].filter((id) => had.has(id) && id.endsWith('p') && order(id, todo[0]) > 0)].sort(order);
  await Promise.all(run.filter((id) => !names.get(id)).map(async (id) => { try { const v = JSON.parse((await kv.get(INP + id)) || 'null'); if (v) names.set(id, v); } catch (_) {} }));
  const res = {}, ok = []; let ren = false;
  for (const id of run) {
    const b = names.get(id); if (!b || !(b.text || b.patch)) continue;
    if (b.patch) { if (applyAll(data, JSON.parse(JSON.stringify(b.patch)), once.has(id))) ren = true; res[id] = { ok: true }; }
    else try { res[id] = await applyIntake(data, b, tOf(id) || Date.now()); } catch (e) { res[id] = { ok: true, skipped: true, reason: 'parse_error', why: String((e && e.message) || e).slice(0, 160) }; }
    if (!had.has(id)) ok.push(id);
  }
  if (!ok.length) return { none: true, res };
  if (own.length === 1 && ok.length === 1 && res[own[0].id] && res[own[0].id].same) return { none: true, res, same: true };
  data.conf.inDone = [...had, ...ok].filter((id) => tOf(id) > old);
  return { data, res, only: !ren && run.length === own.length };
}
/* 따로 적어 둔 글 가운데 아직 매물장에 없는 것을 모두 합친다. own = 방금 적은 글(목록에 늦게 보일 수 있어 직접 넘긴다).
   own 이 있으면 저장된 자료에 정말 들어갔는지 확인하고, 확인하지 못하면 lost 를 붙여 돌려준다 */
async function drain(kv, own, baseTag) {
  own = own || []; const names = new Map(); for (const o of own) names.set(o.id, o.b);
  /* 목록 보기는 하루 횟수가 정해져 있다 — 막혀도 방금 온 것은 합친다. 나머지는 다음에 합쳐진다 */
  if (typeof kv.list === 'function') try { let c; for (let p = 0; p < 5; p++) { const r = await kv.list({ prefix: INP, ...(c ? { cursor: c } : {}) }); for (const k of r.keys || []) { const id = k.name.slice(INP.length); if (!names.has(id)) names.set(id, null); } if (r.list_complete !== false || !r.cursor) break; c = r.cursor; } } catch (_) {}
  /* 읽을 때마다 '이미 합쳐졌던 번호'를 모은다 — 누가 옛 자료로 덮어도 빠진 것을 번호로 찾아 되살린다. 번호(rev)는 뒤로 가지 않는다 */
  /* once = 전에 한 번 합쳐졌던 번호. 되살릴 때는 차례대로 그대로 얹는다 */
  let top = 0, res = {}; const once = new Set();
  const look = async () => { const c = await read(kv); top = Math.max(top, c.rev); for (const id of doneOf(c.data)) { once.add(id); if (!names.has(id)) names.set(id, null); } return c; };
  let cur = await look();
  for (let n = 0; n < (own.length ? TRY : 1); n++) {
    let m = null;
    for (let i = 0; i < 4; i++) { m = await merge(kv, cur, names, own, once); if (m.none) break; const c = await look(); if (c.tag === cur.tag) break; cur = c; m = null; }
    if (!m) m = await merge(kv, cur, names, own, once);
    res = { ...res, ...m.res };
    if (m.none) { if (m.same) try { await kv.delete(INP + own[0].id); } catch (_) {} return { cur, res }; }
    if (new TextEncoder().encode(JSON.stringify(m.data)).length > MAX) return { cur, res, big: true };
    let w = null; try { w = await write(kv, top + 1, m.data); } catch (e) { if (!own.length) throw e; }
    if (!w) { await zz(jit(1100, 1700)); cur = await look(); continue; }
    top = Math.max(top, w.rev);
    if (!own.length) return { cur: { rev: w.rev, savedAt: w.savedAt, tag: w.tag, data: m.data }, res };
    const before = cur.tag; await zz(jit(350, 600)); cur = await look();
    const has = new Set(doneOf(cur.data));
    if (own.every((o) => has.has(o.id))) return { cur, res, alone: m.only && cur.tag === w.tag && before === baseTag };
    await zz(jit(700, 1300)); cur = await look();   /* 다른 저장이 덮었다 — 최신 위에 다시 합친다 */
  }
  const has = new Set(doneOf(cur.data));
  return { cur, res, lost: !own.every((o) => has.has(o.id)) };
}
async function intake(kv, b) {
  const text = String(b.text == null ? '' : b.text).trim().slice(0, 8000);
  if (!text) return out({ ok: false, code: 'bad_text' }, 400);
  /* 은행 입출금 알림(농협 입금 …원 잔액 …원)은 매물이 아니다 */
  if (/잔액/.test(text) && /(?:입금|출금|지급|이체)\s*[\d,]{4,}\s*원/.test(text) && !/평|㎡|토지|상가|건물|공장|창고|임야|아파트|주택|매매|매도/.test(text)) return out({ ok: true, skipped: true, reason: 'non_listing' });
  const mk = (t, x) => ({ text: t, sender: b.sender == null ? '' : clip(b.sender, 120), phone: clip(b.phone, 40), source: clip(b.source, 20), ...(x || {}) });
  let many = []; try { many = R.splitMany(text); } catch (_) {}
  const recs = many.length > 1 ? many.map((t) => mk(t)) : [];
  if (!recs.length) {
    /* 655 — 파서 예외를 non_listing 으로 숨기지 않는다. 비매물이면 저장하지 않고 이유(why)만 돌려준다 */
    let l = null, perr = null; try { l = R.parseOne049(text); } catch (e) { perr = e; }
    const f = l ? R.listingFields(l, text) : null, thin = !f || (!f.addr && !f.area && !f.price), short = text.length < 200;
    if (thin && short && R.isHold(text)) recs.push(mk(text, { ask: 'hold' }));
    else if (thin && short && R.isDone(text)) recs.push(mk(text, { ask: 'done' }));
    else if (!l) {
      if (perr) return out({ ok: true, skipped: true, reason: 'parse_error', why: String((perr && perr.message) || perr).slice(0, 160) });
      let why = ''; try { why = R.nonListing049(text) || ''; } catch (_) {}
      /* 「○○ 구합니다」 — 지역이나 물건 종류가 적힌 것만 찾는 글로 모은다 */
      if (!(why === '구함' && (R.kindOf(text) || R.regionOf(text)))) return out({ ok: true, skipped: true, reason: 'non_listing', why });
      recs.push(mk(text, { want: true }));
    } else if (thin) return out({ ok: true, skipped: true, reason: 'non_listing', why: '물건단서없음' });   /* 655 — 주소·면적·가격 중 하나도 못 읽은 글 */
    else recs.push(mk(text));
  }
  const own = recs.map((rec) => ({ id: newId(), b: rec }));
  await Promise.all(own.map((o) => kv.put(INP + o.id, JSON.stringify(o.b), { expirationTtl: IN_TTL })));
  const d = await drain(kv, own); if (d.big) return out({ ok: false, code: 'too_long' }, 413);
  const rs = own.map((o) => d.res[o.id] || { ok: true, added: true });
  return out(rs.length > 1 ? { ok: true, added: rs.some((x) => x.added), split: rs.length, title: rs.map((x) => x.title).filter(Boolean).join(' / '), rev: d.cur.rev } : { ...rs[0], rev: d.cur.rev });
}

/* ══ 031 — 화면에서 고친 것도 '바꾼 칸'만 따로 적어 둔 뒤 합친다 ══
   전에는 두 기기가 거의 동시에 저장하면 둘 다 '저장됨'이 뜨고 한쪽이 사라졌다. 이제 받은 글과 같은 줄에 고친 내역을 세우고,
   매물장에 들어간 번호(conf.inDone)로 빠진 것을 찾아 다시 합친다 */
const J = (v) => JSON.stringify(v), isO = (v) => !!v && typeof v === 'object' && !Array.isArray(v), prim = (v) => Array.isArray(v) && v.every((x) => typeof x !== 'object');
const byId = (v) => new Map((Array.isArray(v) ? v : []).filter((x) => x && x._id != null).map((x) => [String(x._id), x]));
const NEST = ['tones'], IDS = ['wants', 'asks'];
/* w = 고치기 전 값. 그사이 다른 기기가 그 칸을 바꿨으면 말없이 덮지 않는다(675) */
function diffRows(a, b, was) { const A = byId(a), B = byId(b), p = {}; for (const [id, y] of B) { const x = A.get(id); if (!x) { p[id] = { n: y }; continue; } const s = {}, d = [], w = {}; for (const k of Object.keys(y)) if (J(x[k]) !== J(y[k])) { s[k] = y[k]; w[k] = x[k] === undefined ? null : x[k]; } for (const k of Object.keys(x)) if (!(k in y)) d.push(k); if (Object.keys(s).length || d.length) p[id] = { ...(Object.keys(s).length ? { s, ...(was ? { w } : {}) } : {}), ...(d.length ? { d } : {}) }; } for (const id of A.keys()) if (!B.has(id)) p[id] = { x: 1 }; return p; }
function applyRows(list, p, force) { const M = byId(list), out1 = []; for (const x of list) { const q = x && p[x._id]; if (!q || q.n) { out1.push(x); continue; } if (q.x) continue; const y = { ...x }; for (const k of Object.keys(q.s || {})) if (force || !q.w || J(x[k] === undefined ? null : x[k]) === J(q.w[k])) y[k] = q.s[k]; for (const k of q.d || []) delete y[k]; out1.push(y); } for (const id of Object.keys(p)) if (p[id].n && !M.has(id)) out1.push(p[id].n); return out1; }
function diffAll(a, b, was) {
  const p = {}; for (const k of COLS) { const r = diffRows(a[k], b[k], was); if (Object.keys(r).length) p[k] = r; }
  const ca = a.conf || {}, cb = b.conf || {}, c = {};
  for (const k of new Set([...Object.keys(ca), ...Object.keys(cb)])) { if (k === 'inDone' || J(ca[k]) === J(cb[k])) continue;
    if (IDS.includes(k)) c[k] = { rows: diffRows(ca[k], cb[k]) };
    else if (NEST.includes(k) && (isO(ca[k]) || isO(cb[k]))) { const m = {}; for (const i of new Set([...Object.keys(ca[k] || {}), ...Object.keys(cb[k] || {})])) if (J((ca[k] || {})[i]) !== J((cb[k] || {})[i])) m[i] = (cb[k] || {})[i] ?? null; c[k] = { map: m }; }
    else if ((prim(ca[k]) || ca[k] == null) && prim(cb[k])) { const x = new Set(ca[k] || []), y = new Set(cb[k]); c[k] = { add: [...y].filter((i) => !x.has(i)), del: [...x].filter((i) => !y.has(i)) }; }
    else c[k] = cb[k] === undefined ? { gone: 1 } : { v: cb[k] }; }
  if (Object.keys(c).length) p.conf = c; return p;
}
function applyAll(data, p, force) {
  const taken = new Set(data.matches.map((m) => +m.no)); let ren = false;
  /* 두 기기가 같은 번호로 보낼 글을 만들면 결과가 섞인다 — 나중 것에 새 번호를 준다 */
  if (p.matches) for (const id of Object.keys(p.matches)) { const n = p.matches[id].n; if (n && !data.matches.some((m) => m._id === id)) { if (taken.has(+n.no)) { p.matches[id] = { n: { ...n, no: Math.max(0, ...taken) + 1 } }; ren = true; } taken.add(+p.matches[id].n.no); } }
  for (const k of COLS) if (p[k]) data[k] = applyRows(data[k], p[k], force);
  for (const [k, q] of Object.entries(p.conf || {})) { const v = data.conf[k];
    if (q.rows) data.conf[k] = applyRows(Array.isArray(v) ? v : [], q.rows);
    else if (q.map) { const m = { ...(isO(v) ? v : {}) }; for (const [i, x] of Object.entries(q.map)) if (x === null) delete m[i]; else m[i] = x; data.conf[k] = m; }
    else if (q.add) { const del = new Set(q.del); data.conf[k] = [...new Set([...(Array.isArray(v) ? v : []).filter((i) => !del.has(i)), ...q.add])].slice(-2000); }
    else if (q.gone) delete data.conf[k]; else data.conf[k] = q.v; }
  return ren;
}
/* 675 — 내가 바꾼 칸이 저장된 자료에 그대로 있나. 같은 칸을 다른 기기가 동시에 고쳐 그쪽 값이 남았으면 false */
function holds(data, p) {
  const rows = (list, q) => { const M = byId(list); return Object.keys(q).every((id) => { const x = M.get(id), o = q[id]; if (o.x) return !x; if (!x) return false; return o.n ? true : Object.keys(o.s || {}).every((k) => J(x[k]) === J(o.s[k])) && (o.d || []).every((k) => !(k in x)); }); };
  if (!COLS.every((k) => !p[k] || rows(data[k], p[k]))) return false;
  return Object.entries(p.conf || {}).every(([k, q]) => { const v = (data.conf || {})[k];
    if (q.rows) return rows(v, q.rows);
    if (q.map) return Object.entries(q.map).every(([i, x]) => (x === null ? !(isO(v) && i in v) : isO(v) && J(v[i]) === J(x)));
    if (q.add) return true;   /* 목록에 더하고 빼는 것은 서로 부딪치지 않는다 */
    return q.gone ? v === undefined : J(v) === J(q.v); });
}
/* cur 에서 next 로 바뀐 칸만 적어 두고 합친다 */
async function commitDiff(kv, cur, next, was) {
  const p = diffAll(full(cur.data), next, was); if (!Object.keys(p).length) return { cur, res: {}, alone: true };
  const own = { id: newId() + 'p', b: { patch: p } }; await kv.put(INP + own.id, JSON.stringify(own.b), { expirationTtl: IN_TTL });
  const d = await drain(kv, [own], cur.tag); if (!d.big && !d.lost && !holds(d.cur.data, p)) d.clash = true;
  return d;
}

/* ── Gemini: buyer-match.js 와 같은 모델 폴백 ── */
const MODELS = (env) => [env && env.GEMINI_MODEL,
  'gemini-3.5-flash-lite', 'gemini-3-flash-preview', 'gemini-2.5-flash-lite', 'gemini-2.5-flash',
  'gemini-2.0-flash', 'gemini-1.5-flash'].filter((v, i, a) => v && a.indexOf(v) === i);
async function gem(env, prompt, maxTok) {
  const body = { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0, maxOutputTokens: maxTok || 4096, responseMimeType: 'application/json' } };
  let code = 'ai_fail';
  for (const m of MODELS(env)) {
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => null);
      if (r.status === 429) { code = 'rate_limited'; continue; }
      if (!r.ok || !j) continue;
      let txt = '';
      try { txt = j.candidates[0].content.parts.map((p) => p.text || '').join(''); } catch (_) { continue; }
      const a = txt.indexOf('{'), b = txt.lastIndexOf('}');
      if (a < 0 || b <= a) continue;
      try { return { json: JSON.parse(txt.slice(a, b + 1)), model: m }; } catch (_) { continue; }
    } catch (_) { /* 다음 모델 */ }
  }
  return { code };
}

/* ── 프롬프트 재료: 길이를 자르고 전화번호를 가린다 ── */
const mask = (t) => String(t == null ? '' : t)
  .replace(/(01[016789])[-.\s]?\d{3,4}[-.\s]?\d{4}/g, '$1-****-****')
  .replace(/(0[2-8][0-9]?)[-.\s]?\d{3,4}[-.\s]?\d{4}/g, '$1-***-****')
  .replace(/(1[568]\d\d)[-.\s]?\d{4}(?!\d)/g, '$1-****');
const s = (v, n = 300) => mask(v).slice(0, n).trim();
const arr = (v, n) => (Array.isArray(v) ? v : []).filter((x) => x && typeof x === 'object').slice(0, n);

const TASK = {
  compose: { tok: 800, make: (p) => { const l = p.listing || {}; return `너는 부동산 중개인 본인이 되어 손님에게 매물 소개 메시지를 쓴다. 아래 '내 말투'를 그대로 흉내 내라(어미, 길이, 이모티콘, 줄바꿈 습관까지). 첫머리에 호칭 "${s(p.hon, 60)}"을 그대로 쓴다. 3~5줄. '내 말투' 안에 반말·존댓말 지시가 있으면 그 지시가 가장 우선이다. 과장·지어낸 정보 금지, 매물 정보에 있는 것만. 지인·기존 손님에게 1:1로 보내는 안내 글이다. 광고 표기나 수신거부 번호는 넣지 마라. 맨 끝의 보내는 곳(중개법인 이름·대표번호)은 따로 붙이니 쓰지 마라. 중개보조원 개인 이름·번호는 넣지 마라.
내 말투: ${s(p.tone, 1500) || '짧고 편한 존댓말, "~요" 체, 핵심만'}
매물: ${JSON.stringify({ 제목: s(l.제목), 정보: s(l.정보), 특징: s(l.특징) })}
손님 조건: ${s(p.want)}
JSON만: {"text":""}`; },
    /* 끝줄은 AI 에 번호를 주지 않고 서버가 그대로 붙인다 */
    done: (j, p) => {
      const body = String((j && j.text) || '').split('\n').filter((x) => !/수신\s*거부/.test(x)).join('\n').replace(/[(\[]\s*광고\s*[)\]]\s*/g, '').trim().slice(0, 700);
      if (!body) return null;
      const end = [String(p.agency || '').slice(0, 60).trim(), String(p.phone || '').slice(0, 30).trim()].filter(Boolean).join(' ');
      return { text: end ? body + '\n' + end : body };
    } },
  intake: { tok: 4096, make: (p) => `한국 부동산 중개 보조. 아래 글에서 매물을 나눠 정리하고, 각 매물에 판단(좋다|보통|별로)과 이유(30자 이내)를 매겨라. 경매·공매 물건은 빼라. 판단 기준: 좋다 = 시세 대비 싸거나 급매·교환으로 실사용 조건이 좋음 / 보통 = 무난함 / 별로 = 비싸거나 조건이 나쁨. 시세 대비 싼 정도(임대가 있으면 연 임대 ÷ 목표 수익률로 본 적정가 대비), 도로·경사·용도 같은 실사용성, 급매·교환 여부를 본다. 이유에 점수 숫자를 쓰지 마라. 사장님이 전에 내린 판단을 참고해 기준을 맞춰라. 글에 없는 값은 빈칸, 지어내지 마라.
가격·거래구분·상태가 없어도 주소·지번·면적 중 하나라도 있으면 반드시 items에 담아라. 모르는 값은 빈칸('')으로 두고, 항목을 빼지 마라.
「매매가 미정」, 「가격 협의」, 「금액 미정」처럼 가격이 없어도 물건이다 — items에 담고 price는 빈칸.
같은 줄·같은 칸에 금액과 다른 설명이 섞여 있어도(예: '매매 3억 급매 급처분', '평당 85만 즉시', '7억5천 대출 1억8천') 숫자와 단위(억·만·천만·만원·평당)를 분리해 price에 넣어라. 대출·융자·보증금은 매매가가 아니다.
진짜 매물 글일 때 items는 절대 비우지 마라. 경매·공매·은행 입출금 알림·인사·광고 글만 items를 빈 배열로 둔다.
'입금 9억', '입금가 9억', '급입금 9억'은 은행 알림이 아니라 부동산 업자끼리 '최소 이 금액은 지켜 달라'고 적는 하한선이다. 이런 글은 매물이니 반드시 담고, 그 금액은 "입금가"에만 넣어라. price에는 매매가만 넣고, 매매가가 없으면 빈칸으로 둬라. title·features·reason에는 입금가를 쓰지 마라. '입금 33%' 같은 비율은 입금가가 아니다.
'오피스텔과 교환', '교환: 빌라'처럼 바꾸고 싶은 물건은 type에 넣지 말고 "원함"에만 넣어라. type은 내놓은 물건의 종류다. 모르면 빈칸.
대지와 건평이 둘 다 있으면 area를 "대지 218평, 건물 28평"처럼 둘 다 적어라. 한 글에 물건이 여럿이면 다른 물건의 면적·가격을 섞지 마라.
"매매완료", "계약완료" 바로 뒤에 적힌 주소는 이미 팔린 물건이니 담지 마라. 융자·대출·보증금·신고가를 매매가로 쓰지 마라.
자금계획, 대출 광고, 부고, 앱 알림은 매물이 아니다. 글이 링크뿐이면 내용을 지어내지 말고 items를 비워라.
같은 물건 판단: 아래 '이미 있는 매물' 중 지번이 같거나, 지역·종류가 같고 면적 차이 5% 이내·가격 차이 15% 이내면 같은 물건이다. 그때 same에 그 id를 넣어라.
글에 "계약완료", "거래완료", "보류", "빠졌" 같은 말이 있으면 status를 "완료"로, "가격 조정", "인하" 등은 새 가격을 price에 넣어라.
그리고 각 매물이 조건에 맞는 손님 id를 골라라(지역·종류·예산이 맞을 때만).
사장님 판단 예: ${JSON.stringify(arr(p.liked, 20).map((x) => ({ 물건: s(x.물건), 판단: s(x.판단, 10) })))}
이미 있는 매물: ${JSON.stringify(arr(p.known, 200).map((x) => ({ id: s(x.id, 64), t: s(x.t), i: s(x.i), addr: s(x.addr, 80) })))}
손님: ${JSON.stringify(arr(p.buyers, 800).map((x) => ({ id: s(x.id, 64), 조건: s(x.조건) })))}
글: ${s(p.text, 30000)}
JSON만: {"items":[{"same":"","status":"유효|완료","title":"지역+종류+핵심 한 줄","region":"","addr":"지번 주소(동·리+번지, 글에 있으면 그대로, 없으면 빈칸)","type":"토지|아파트|단독·전원주택|상가|공장·창고|빌라|오피스텔|기타","deal":"매매|전세|월세|교환","price":"","입금가":"","area":"","원함":"","features":"80자 이내","url":"글에 있는 https 원문 주소","판단":"좋다|보통|별로","reason":"","match":["손님id"]}]}` },
  group: { tok: 1024, make: (p) => `부동산 중개인의 매물 출처 관계를 추정한다. 같은 물건(주소·면적·가격이 거의 같은 것)이 서로 다른 사람에게서 들어왔으면 그 두 사람은 서로 소통하는 사이일 가능성이 높다. 이미 기록된 관계는 다시 제안하지 마라. 근거가 약하면 제안하지 마라.
사람: ${JSON.stringify(arr(p.people, 800).map((x) => ({ id: s(x.id, 64), 이름: s(x.이름, 60) })))}
기록된 관계: ${JSON.stringify(arr(p.links, 2000).map((x) => [s(x[0], 64), s(x[1], 64)]))}
매물(받은 사람 id): ${JSON.stringify(arr(p.listings, 300).map((x) => ({ from: s(x.from, 64), t: s(x.t), i: s(x.i) })))}
JSON만: {"pairs":[{"a":"id","b":"id","why":"25자 이내 근거"}]}` },
  tone: { tok: 1024, make: (p) => `아래는 한 부동산 중개인이 실제로 보낸 카톡·문자다. 이 사람의 말투를 다른 AI가 흉내 낼 수 있게 정리해라: 호칭 쓰는 법, 어미, 문장 길이, 맞춤법·띄어쓰기 습관, 이모티콘·물결표, 자주 쓰는 표현, 매물 소개 순서. 8줄 이내, 예시 문장 2개 포함.
${s(p.samples, 8000)}
JSON만: {"tone":""}` },
};

/* 050 · 614 — AI 가 매물을 하나도 못 찾았을 때만 규칙 파서로 한 번 더 본다(AI 추가 호출 없음). 비매물이면 null */
function ruleItem(text) {
  let l = null, f = null;
  try { l = R.parseOne049(text); f = l && R.listingFields(l, text); } catch (_) { return null; }
  if (!f || !(f.addr || f.area || f.price)) return null;
  const per = f.price ? null : /평당\s*[\d,.]+\s*(?:천\s*)?만\s*원?/.exec(text);
  return { same: '', status: '유효', title: clip(f.title, 120), region: clip(f.region, 60), addr: clip(f.addr, 80), type: clip(f.type, 30), deal: clip(f.deal, 20),
    price: clip(saleOnly(text, f.price) || (per && !/입금\s*가?\s*[:：]?\s*$/.test(text.slice(0, per.index)) ? per[0].trim() : ''), 60), 원함: clip(f.want, 60), 입금가: clip(floorsOf(text)[0] || '', 60), area: clip(f.area, 60), features: featOf(text, l),
    url: /^https:\/\//.test(f.url || '') ? clip(f.url, 400) : '', score: 0, reason: '', match: [] };
}
/* 050 · 616 — 판단(좋다·보통·별로)을 숫자로도 채운다: /listing2/·/listing2/v2/ 가 score 숫자를 그대로 읽는다 */
const GRADE_SCORE = { 좋다: 80, 보통: 55, 별로: 25 };
function finishIntake(json, text) {
  if (!Array.isArray(json.items) || !json.items.length) {
    const it = ruleItem(String(text || '').slice(0, 30000));
    json.items = it ? [it] : [];
    if (it) json.fromRule = true;
  }
  for (const o of json.items) {
    if (!o || typeof o !== 'object') continue;
    const g = GRADE_SCORE[String(o['판단'] || o.judge || '').trim()];
    if (g && (o.score == null || o.score === '')) o.score = g;
  }
}

/* ── 진단 통로(2026-12-24) — 주소만 내주고 결과만 받는다. 결과는 매물장(l2:snapshot)과 따로 두어 고치는 중인 자료와 부딪치지 않는다 ── */
const DXK = 'l2:dx', DX_E = ['noaddr', 'addr', 'parcel', 'net', 'cad', 'slow', 'js'];
const dxLive = (l) => l && l.status !== '숨김' && l.status !== '완료' && l.tier !== '버림';
/* 주소 칸에 섞여 들어온 번호·입금가까지 걷어 낸다 */
/* 지역 + 번지로 내준다 — '신천리 산21-3'만 주면 이름이 같은 다른 동네가 진단된다. listing2/v2 의 dxAddr 와 같은 식 */
function fullAddr(l) {
  const a = String(l.addr || '').replace(/\s+/g, ' ').trim(), r = String(l.region || '').replace(/\s+/g, ' ').trim(); if (!a || !r) return a;
  const A = a.split(' '), G = r.split(' '); if (a.startsWith(r) || /(?:특별시|광역시|도|시|군)$/.test(A[0])) return a;
  const i = G.indexOf(A[0]); if (i >= 0) return [...G.slice(0, i), ...A].join(' ');
  return (/(?:로|길)$/.test(A[0]) ? [...G.filter((x) => !/(?:동|리)$/.test(x)), ...A] : [...G, ...A]).join(' ');
}
const dxAddr = (l) => clip(mask(noFloor(fullAddr(l))), 80).trim();
const dxStrs = (v) => (Array.isArray(v) ? v : []).slice(0, 12).map((x) => clip(mask(x), 120));
const dxClean = (d) => ({ e: DX_E.includes(d.e) ? d.e : '', f: dxStrs(d.f), b: dxStrs(d.b), w: dxStrs(d.w), ...(Array.isArray(d.js) && d.js.length ? { js: dxStrs(d.js) } : {}), at: Math.min(+d.at || 0, Date.now()) });
async function dxRead(kv) { try { const j = JSON.parse((await kv.get(DXK)) || '{}'); return j && typeof j === 'object' ? j : {}; } catch (_) { return {}; } }
function dxMerge(data, dx) {
  if (!data || !Array.isArray(data.listings)) return data;
  return { ...data, listings: data.listings.map((l) => { const d = l && Object.prototype.hasOwnProperty.call(dx, l._id) ? dx[l._id] : null;
    return d && d.addr === dxAddr(l) && d.at > ((l.dx && l.dx.at) || 0) ? { ...l, dx: { ...d, addr: fullAddr(l) } } : l; }) };
}
async function dxPath(kv, b) {
  if (!kv) return out({ ok: false, code: 'kv_missing', msg: '서버 저장이 연결되지 않았어요.' });
  try {
    const live = (((await read(kv)).data || empty()).listings || []).filter(dxLive), old = await dxRead(kv);
    if (b.mode === 'dxlist') return out({ ok: true, items: live.map((l) => { const a = dxAddr(l), d = old[l._id];
      const best = d && d.addr === a && d.at > ((l.dx && l.dx.at) || 0) ? d : l.dx && l.dx.addr === fullAddr(l) ? { ...dxClean(l.dx), addr: a } : null;
      return { id: String(l._id), addr: a, dx: best }; }) });
    if (!b.results || typeof b.results !== 'object' || Array.isArray(b.results)) return out({ ok: false, code: 'bad_data' }, 400);
    /* 보내는 쪽이 이번에 한 것을 매번 통째로 보낸다 — KV 가 늦게 퍼져도 앞 묶음이 사라지지 않는다 */
    const next = {}; let n = 0;
    for (const l of live) {
      const id = String(l._id), a = dxAddr(l), r = Object.prototype.hasOwnProperty.call(b.results, id) ? b.results[id] : null;
      if (r && typeof r === 'object' && r.addr === a) { next[id] = { ...dxClean(r), addr: a }; n++; }
      else if (old[id]) next[id] = old[id];
    }
    await kv.put(DXK, JSON.stringify(next));
    return out({ ok: true, saved: n });
  } catch (_) { return out({ ok: false, code: 'kv_fail', msg: '서버 저장에 실패했어요.' }); }
}

/* 매크로는 글을 JSON 안에 그대로 끼워 넣는다 — 줄바꿈·따옴표가 든 글이면 JSON 이 깨져 진짜 매물 글이 400 으로 버려졌다(2026-12-25).
   깨진 본문은 아는 칸 이름으로만 끊어 읽고, intake 일 때만 쓴다. 인증은 뒤에서 그대로 거친다 */
const LAX = 'mode|pin|token|source|sender|phone|text';
function laxIntake(raw) {
  const t = String(raw || '').slice(0, 40000), o = {};
  const re = new RegExp('(?:^\\s*\\{|",?|,)\\s*"(' + LAX + ')"\\s*:\\s*"', 'g'), at = [];
  for (let m; (m = re.exec(t));) { at.push({ k: m[1], cut: m.index, from: re.lastIndex }); re.lastIndex--; }
  at.forEach((x, i) => {
    if (x.k in o) return;
    let v = t.slice(x.from, i + 1 < at.length ? at[i + 1].cut : t.length);
    if (i + 1 === at.length) v = v.replace(/"\s*,?\s*\}\s*$/, '');
    o[x.k] = v.replace(/\\r\\n|\\n/g, '\n').replace(/\\"/g, '"').replace(/\r\n?/g, '\n');
  });
  return o.mode === 'intake' ? o : null;
}
async function bodyOf(request) {
  let raw = ''; try { raw = await request.text(); } catch (_) { return null; }
  try { return JSON.parse(raw); } catch (_) { return laxIntake(raw); }
}

export async function onRequestOptions() { return new Response(null, { status: 204, headers: CORS }); }

export async function onRequestGet({ env }) {
  env = env || {};
  return out({ ok: true, ready: { kv: !!store(env), pin: !!env.MASTER_PIN, ai: !!env.GEMINI_API_KEY } });
}

export async function onRequestPost({ request, env }) {
  env = env || {};
  const b = await bodyOf(request);
  if (!b || typeof b !== 'object') return out({ ok: false, code: 'bad_data' }, 400);
  if (!env.MASTER_PIN) return out({ ok: false, code: 'no_pin' });
  let scope = '';
  try { scope = await tokenScope(env, request.headers.get('x-kts-master') || b.token); } catch (_) { return out({ ok: false, code: 'kv_fail', msg: '서버 저장 칸을 읽지 못했어요.' }, 503); }
  const tokOk = scope === 'all';
  /* 진단 표로는 이 두 가지만 된다 — 손님·연락처·입금가·받은 글은 여기로 나가지 않는다 */
  if (b.mode === 'dxlist' || b.mode === 'dxsave') return scope ? dxPath(store(env), b) : out({ ok: false, code: 'bad_token' }, 401);
  let pinOk = false;
  if (b.mode === 'intake') {
    const hp = request.headers.get('x-kts-pin'), bp = b.pin;
    pinOk = (hp != null && String(hp).trim() !== '' && same(String(hp).trim(), String(env.MASTER_PIN))) ||
            (bp != null && String(bp).trim() !== '' && same(String(bp).trim(), String(env.MASTER_PIN)));
  }
  if (!tokOk && !pinOk) return out({ ok: false, code: 'bad_token' }, 401);

  if (b.mode === 'ai') {
    const t = Object.prototype.hasOwnProperty.call(TASK, b.task) ? TASK[b.task] : null;
    if (!t) return out({ ok: false, code: 'bad_task' }, 400);
    if (!env.GEMINI_API_KEY) return out({ ok: false, code: 'no_key', msg: 'AI 열쇠가 서버에 없습니다.' });
    if (limited(request.headers.get('CF-Connecting-IP') || 'x')) return out({ ok: false, code: 'rate_limited', msg: '1분에 20번까지예요.' });
    const p = b.payload && typeof b.payload === 'object' ? b.payload : {};
    const r = await gem(env, t.make(p), t.tok);
    const json = r.json && t.done ? t.done(r.json, p) : r.json;
    if (!json) return out({ ok: false, code: r.code || 'ai_fail', msg: r.code === 'rate_limited' ? 'AI 사용량이 잠시 막혔어요.' : 'AI 답을 읽지 못했어요.' });
    if (b.task === 'intake') finishIntake(json, p.text);
    return out({ ok: true, json, model: r.model });
  }

  if (!['load', 'save', 'sent', 'intake', 'ping'].includes(b.mode)) return out({ ok: false, code: 'bad_mode' }, 400);
  const kv = store(env);
  if (!kv) return out({ ok: false, code: 'kv_missing', msg: '서버 저장이 연결되지 않았어요.' });
  try {
    if (b.mode === 'intake') { const r = await intake(kv, b); const j = await r.clone().json().catch(() => null); if (j && j.ok) await hbMark(kv, b, !!j.added); return r; }
    if (b.mode === 'ping') { await hbMark(kv, b, false); return out({ ok: true }); }
    if (b.mode === 'load') { let c; if (b.fresh) { try { c = (await drain(kv, [])).cur; } catch (_) { c = await read(kv); } } else c = await read(kv); return out({ ok: true, ...c, data: dxMerge(c.data, await dxRead(kv)), hb: await hbRead(kv) }); }

    if (b.mode === 'save') {
      const d = b.data;
      if (!d || typeof d !== 'object' || !COLS.every((k) => Array.isArray(d[k]))) return out({ ok: false, code: 'bad_data' }, 400);
      const data = { listings: d.listings, people: d.people, links: d.links, matches: d.matches, conf: d.conf && typeof d.conf === 'object' ? d.conf : {} };
      if (new TextEncoder().encode(JSON.stringify(data)).length > MAX) return out({ ok: false, code: 'too_long' }, 413);
      const cur = await read(kv);
      if ((+b.baseRev || 0) !== cur.rev || (b.baseTag != null && cur.tag && b.baseTag !== cur.tag)) return out({ ok: false, code: 'stale', ...cur }, 409);
      const q = await commitDiff(kv, cur, data, true); if (q.big) return out({ ok: false, code: 'too_long' }, 413);
      /* 675 — 확인하지 못했거나 같은 칸에서 졌으면 '저장됨'이라고 하지 않고 최신 자료를 돌려준다. 화면이 그 위에 다시 얹는다 */
      if (q.lost || q.clash) return out({ ok: false, code: 'stale', ...q.cur }, 409);
      /* 저장하는 사이 다른 것이 같이 합쳐졌으면 합친 자료를 돌려준다 — 화면이 그것을 받아 쓴다 */
      return out({ ok: true, rev: q.cur.rev, savedAt: q.cur.savedAt, tag: q.cur.tag, ...(q.alone ? {} : { data: q.cur.data }) });
    }

    /* sent — PC 발송기가 돌려준 결과(번호 배열) */
    const nums = (v) => new Set((Array.isArray(v) ? v : []).map(Number).filter(Boolean));
    const ok = nums(b.sent), bad = nums(b.failed), rep = nums(b.reply);
    const cur = await read(kv), data = full(cur.data), now = Date.now(), M = data.matches;
    let n = 0;
    for (const m of M) {
      const no = +m.no;
      if (rep.has(no)) {
        Object.assign(m, { status: '답장', replyAt: now }); n++;
        for (const x of M) if (x !== m && x.pid === m.pid && x.status === '예약') Object.assign(x, { status: '대기', why: '답장 온 손님 — 직접 응대' });
      } else if (ok.has(no) && !['보냄', '답장'].includes(m.status)) { Object.assign(m, { status: '보냄', sentAt: now, why: '' }); n++; }
      else if (bad.has(no) && !['보냄', '답장'].includes(m.status)) { Object.assign(m, { status: '대기', why: '발송 실패' }); n++; }
    }
    if (!n) return out({ ok: true, rev: cur.rev, updated: 0 });
    const w = await commitDiff(kv, cur, data); if (w.lost) return out({ ok: false, code: 'stale', rev: w.cur.rev }, 409);
    return out({ ok: true, rev: w.cur.rev, updated: n });
  } catch (_) {
    return out({ ok: false, code: 'kv_fail', msg: '서버 저장에 실패했어요.' });
  }
}
