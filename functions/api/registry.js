/**
 * KTS 원클릭 — 등기고(deunggigo.kr) 등기부 열람·발급 서버 프록시 (지시서큐 094 · 670 · 2026-12-28) · 관리자 전용
 *
 *   GET  /api/registry?action=ready          → {ok, ready}                      (인증 없음 · 키가 있는지만)
 *   GET  /api/registry?action=balance        → {ok, balance, warn?}             (0원)
 *   GET  /api/registry?action=status&id=     → {ok, inquiry}                    (0원)
 *   GET  /api/registry?action=pdf&id=        → application/pdf                  (0원)
 *   POST /api/registry {action:'search', address, kindCls?, recordStatus?}      (0원)
 *   POST /api/registry {action:'request', confirm:true, issueType, …} → {ok, id, inquiry, cost}   ★ 돈이 나가는 유일한 문
 *
 * · 순서 고정: 출처(CORS) → 관리자 토큰(x-kts-master, 전체 표만) → 키 → action → confirm → 입력 → 1일 상한 → 잔액 → 업스트림
 * · 키는 Cloudflare Secret DEUNGGIGO_API_KEY 에만. 응답·로그·저장 칸 어디에도 넣지 않는다.
 * · KV 는 지역 사이에 최대 60초 늦게 퍼진다 — 1일 상한은 서로 다른 지역에서 동시에 부르면 잠깐 어긋날 수 있다.
 * · 문서함 일괄 실행·법인 열람은 여기에 넣지 않는다(과금 위험 · 범위 밖).
 */
import { tokenScope } from './_master-token.js';

const UP = 'https://deunggigo.kr/api/v1';
const ORIGINS = ['https://autooneclick.com', 'https://oneclick-4ex.pages.dev'];
const COST = { 1: 1190, 0: 1490 }, LOW = 2000, MAX_BODY = 8192, DAY_MAX = 20, DAY_WON = 20000;
const PARSED = ['title_section', 'section_a', 'section_b', 'summary_ownership', 'cmort_list_pdf', 'trade_list_pdf'];
const store = (env) => env.QUOTA || env.LISTING2 || env.BUYER_KV || null;
const DAYS = {};   /* 이 인스턴스가 센 오늘 건수 — KV 가 없거나 늦을 때 함께 본다 */

/* ── 응답 ── */
function cors(request) {
  const o = request.headers.get('Origin');
  return ORIGINS.includes(o) ? {
    'Access-Control-Allow-Origin': o, Vary: 'Origin', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, x-kts-master',
    'Access-Control-Expose-Headers': 'Content-Type, Content-Disposition, Content-Length', 'Access-Control-Max-Age': '600',
  } : { Vary: 'Origin' };
}
const json = (x, o, status = 200) => {
  let s = JSON.stringify(o); const k = x.env.DEUNGGIGO_API_KEY;
  if (k) s = s.split(k).join('***');   /* 공급사가 오류 문장에 키를 되돌려 줘도 밖으로 내보내지 않는다 */
  return new Response(s, { status, headers: { ...x.cors, 'Content-Type': 'application/json;charset=UTF-8', 'Cache-Control': 'no-store' } });
};
const fail = (x, status, code, error, more) => json(x, { ok: false, code, error, ...more }, status);

/* ── 문지기: 관리자 토큰 → 키. 통과하면 null ── */
async function guard(x) {
  let scope = '';
  try { scope = await tokenScope(x.env, x.request.headers.get('x-kts-master')); } catch (_) { return fail(x, 503, 'kv_fail', '서버 저장 칸을 읽지 못했어요.'); }
  if (!scope) return fail(x, 401, 'bad_token', '다시 로그인해 주세요.');
  if (scope !== 'all') return fail(x, 403, 'forbidden', '이 표로는 등기부를 다룰 수 없어요.');
  if (!x.env.DEUNGGIGO_API_KEY) return fail(x, 503, 'no_key', 'DEUNGGIGO_API_KEY 미설정');
  return null;
}

/* ── 업스트림 ── */
/* redirect:'manual' — 다른 곳으로 넘기는 응답을 따라가면 Authorization 이 새어 나갈 수 있다 */
const call = (env, method, path, body) => fetch(UP + path, {
  method, redirect: 'manual', signal: AbortSignal.timeout(15000),
  headers: { Authorization: 'Bearer ' + env.DEUNGGIGO_API_KEY, 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}),
});
/** → {ok, j} 또는 {ok:false, res:화면에 줄 응답, code} */
async function ask(x, method, path, body) {
  const bad = (status, code, error, more) => ({ ok: false, status, code, res: fail(x, status, code, error, more) });
  let r, j = null;
  try { r = await call(x.env, method, path, body); } catch (_) { return bad(502, 'upstream_error', '등기고가 응답하지 않아요.'); }
  try { j = await r.json(); } catch (_) { j = null; }
  if (r.status >= 200 && r.status < 300) return j && typeof j === 'object' ? { ok: true, j } : bad(502, 'upstream_error', '등기고 응답을 읽지 못했어요.');
  const code = j && typeof j.code === 'string' && /^[A-Z][A-Z0-9_]{2,40}$/.test(j.code) ? j.code : '';
  if (r.status === 401 || r.status === 403) return bad(502, 'upstream_auth', '등기고 키가 맞지 않아요.');
  if (r.status === 402) return bad(402, 'credit_short', '등기고 잔액이 부족해요.');
  if (r.status === 409) return bad(409, 'duplicate', '같은 등기부를 이미 처리하고 있어요.');
  if (r.status === 429) return bad(502, 'upstream_rate', '등기고 호출이 많아 잠시 막혔어요.');
  if (r.status === 404 && !code) return bad(404, 'not_found', '해당 열람 건이 없어요.');
  if (r.status >= 400 && r.status < 500) {
    const m = Array.isArray(j && j.missingFields) ? j.missingFields.filter((f) => /^[A-Za-z0-9_]{1,40}$/.test(f)).slice(0, 20) : [];
    return bad(400, code || 'bad_input', '등기고가 입력을 받지 않았어요.', m.length ? { missingFields: m } : {});
  }
  return bad(502, 'upstream_error', '등기고에서 오류가 났어요.');
}
async function balanceOf(x) {
  const r = await ask(x, 'GET', '/credits/balance'); if (!r.ok) return r;
  const b = r.j.creditBalance;
  return typeof b === 'number' && isFinite(b) ? { ok: true, balance: b } : { ok: false, code: 'upstream_error', res: fail(x, 502, 'upstream_error', '잔액을 읽지 못했어요.') };
}
/** 허용한 칸만 추린다 */
function trim(q) {
  const o = {};
  ['id', 'status', 'cost', 'issueType', 'propertyType', 'uniqueNumber', 'createdAt', 'completedAt', 'errorMessage'].forEach((k) => { if (typeof q[k] === 'string' || typeof q[k] === 'number') o[k] = q[k]; });
  if (q.parsedData && typeof q.parsedData === 'object') { o.parsedData = {}; PARSED.forEach((k) => { if (k in q.parsedData) o.parsedData[k] = q.parsedData[k]; }); }
  return o;
}

/* ── 1일 상한 ── */
const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const cap = (v, d) => (v != null && String(v).trim() !== '' && +v >= 0 ? +v : d);
async function reserve(x, cost) {
  const kv = store(x.env), day = today(), key = 'rg:' + day, max = cap(x.env.REG_DAILY_MAX, DAY_MAX), wonMax = cap(x.env.REG_DAILY_WON, DAY_WON);
  let o = {};
  try { if (kv) o = JSON.parse((await kv.get(key)) || '{}') || {}; } catch (_) { return { res: fail(x, 503, 'kv_fail', '오늘 사용량을 확인하지 못해 요청을 멈췄어요.') }; }
  const mem = DAYS[day] || { n: 0, won: 0 }, n = Math.max(+o.n || 0, mem.n), won = Math.max(+o.won || 0, mem.won);
  if (n + 1 > max || won + cost > wonMax) return { res: fail(x, 429, 'daily_cap', '오늘 상한에 도달했어요.', { n, won, max, wonMax }) };
  Object.keys(DAYS).forEach((d) => { if (d !== day) delete DAYS[d]; });
  const save = () => (kv ? kv.put(key, JSON.stringify(DAYS[day]), { expirationTtl: 172800 }) : null);
  DAYS[day] = { n: n + 1, won: won + cost };   /* 읽고 나서 여기까지 기다림이 없다 — 한 인스턴스 안의 동시 요청은 겹쳐 세지 않는다 */
  const undo = async () => { const d = DAYS[day]; if (!d) return; DAYS[day] = { n: d.n - 1, won: d.won - cost }; try { await save(); } catch (_) { /* 많이 센 채로 남는다 — 안전한 쪽 */ } };
  try { await save(); } catch (_) { DAYS[day].n--; DAYS[day].won -= cost; return { res: fail(x, 503, 'kv_fail', '오늘 사용량을 적지 못해 요청을 멈췄어요. 잠시 뒤 다시 해 주세요.') }; }
  return { undo };
}
/** 최근 요청 50건 — 주소·고유번호·이름·키는 적지 않는다 */
async function note(env, e) {
  const kv = store(env); if (!kv) return;
  try {
    const L = JSON.parse((await kv.get('rg:log')) || '[]');
    await kv.put('rg:log', JSON.stringify([{ ts: new Date().toISOString(), ...e }, ...(Array.isArray(L) ? L : [])].slice(0, 50)), { expirationTtl: 604800 });
  } catch (_) { /* 기록 실패가 이미 접수된 요청의 답을 막지 않게 */ }
}
const maskId = (s) => { s = String(s || ''); return s.length > 6 ? s.slice(0, 4) + '…' + s.slice(-2) : s ? '…' : ''; };

/* ── 입력 ── */
const FIELDS = ['address', 'uniqueNo', 'locAdminRegn1', 'locAdminRegn3', 'locNo', 'locInputSel', 'locBuldName', 'rdAdminRegn1', 'rdAdminRegn2', 'rdName', 'rdBuldNo', 'addrSido', 'kindCls', 'recordStatus'];
const oneOf = (v, list) => list.includes(v);
function fieldsOf(b) {
  const o = {};
  FIELDS.forEach((k) => { if (typeof b[k] !== 'string') return; const v = b[k].replace(/[\u0000-\u001f\u007f]/g, ' ').trim(); if (v && v.length <= 120) o[k] = v; });
  return o;
}
/** → {body, cost} 또는 {code, error, missingFields?} */
function inputOf(b) {
  if (!oneOf(b.issueType, ['1', '0'])) return { code: 'bad_issue_type', error: '열람(1)인지 발급(0)인지 골라 주세요.' };
  const div = b.searchDiv == null ? '2' : b.searchDiv, f = fieldsOf(b);
  if (!oneOf(div, ['1', '2', '3', '4'])) return { code: 'bad_search_div', error: '찾는 방법이 올바르지 않아요.' };
  if (div === '1') {
    if (!/^\d{4}-\d{4}-\d{6}$/.test(f.uniqueNo || '')) return { code: 'bad_unique_no', error: '고유번호 14자리를 확인해 주세요.' };
  } else if (!oneOf(f.kindCls, ['1', '2', '3'])) return { code: 'kindcls_required', error: '토지·건물·집합건물 중 하나를 골라 주세요.' };
  const need = { 1: [], 2: ['address'], 3: ['locAdminRegn1', 'locAdminRegn3', f.locInputSel === '1' ? 'locBuldName' : 'locNo'], 4: ['rdAdminRegn1', 'rdAdminRegn2', 'rdName', 'rdBuldNo'] }[div];
  const miss = need.filter((k) => !f[k] || (k === 'address' && f[k].length < 2));
  if (miss.length) return { code: 'INVALID_SEARCH_INPUT', error: '주소를 확인해 주세요.', missingFields: miss };
  const yn = (v, d) => (oneOf(v, ['Y', 'N']) ? v : d);
  return { cost: COST[b.issueType], body: { ...f, issueType: b.issueType, searchDiv: div, display: oneOf(b.display, ['1', '2']) ? b.display : '1', cmortCheck: yn(b.cmortCheck, 'N'), tradeCheck: yn(b.tradeCheck, 'N'), smryYn: yn(b.smryYn, 'Y'), cache: b.cache === true } };
}

/* ── GET ── */
export async function onRequestOptions({ request }) { return new Response(null, { status: 204, headers: cors(request) }); }

export async function onRequestGet({ request, env }) {
  const x = { request, env: env || {}, cors: cors(request) }, q = new URL(request.url).searchParams, action = q.get('action');
  if (action === 'ready') return json(x, { ok: true, ready: !!x.env.DEUNGGIGO_API_KEY });
  const stop = await guard(x); if (stop) return stop;
  if (action === 'balance') {
    const r = await balanceOf(x);
    return r.ok ? json(x, { ok: true, balance: r.balance, ...(r.balance < LOW ? { warn: '잔액 2,000원 미만' } : {}) }) : r.res;
  }
  if (action !== 'status' && action !== 'pdf') return fail(x, 400, 'bad_action', '알 수 없는 요청이에요.');
  const id = q.get('id') || '';
  if (!/^[A-Za-z0-9_-]{4,80}$/.test(id)) return fail(x, 400, 'bad_id', '열람 번호가 올바르지 않아요.');
  if (action === 'status') {
    const r = await ask(x, 'GET', '/inquiries/' + id); if (!r.ok) return r.res;
    const i = r.j.inquiry && typeof r.j.inquiry === 'object' ? trim(r.j.inquiry) : null;
    return i && i.status ? json(x, { ok: true, inquiry: i }) : fail(x, 502, 'upstream_error', '등기고 응답을 읽지 못했어요.');
  }
  try {
    const up = await call(x.env, 'GET', '/inquiries/' + id + '/pdf');
    if (up.status === 404) return fail(x, 404, 'pdf_not_found', 'PDF가 아직 없거나 만들어지지 않았어요.');
    if (up.status === 401 || up.status === 403) return fail(x, 502, 'upstream_auth', '등기고 키가 맞지 않아요.');
    if (up.status !== 200 || !/pdf|octet-stream/i.test(up.headers.get('Content-Type') || '')) return fail(x, 502, 'upstream_error', 'PDF를 받지 못했어요.');
    /* 끝까지 받은 뒤 넘긴다 — 흘려보내면 15초 제한에 걸린 PDF가 반만 저장될 수 있다 */
    const buf = await up.arrayBuffer();
    return new Response(buf, { status: 200, headers: { ...x.cors, 'Content-Type': 'application/pdf', 'Content-Disposition': up.headers.get('Content-Disposition') || 'attachment; filename="registry.pdf"', 'Cache-Control': 'no-store' } });
  } catch (_) { return fail(x, 502, 'upstream_error', 'PDF를 받지 못했어요.'); }
}

/* ── POST ── */
export async function onRequestPost({ request, env }) {
  const x = { request, env: env || {}, cors: cors(request) };
  const stop = await guard(x); if (stop) return stop;
  let b = null;
  if (+(request.headers.get('content-length') || 0) > MAX_BODY) return fail(x, 413, 'too_big', '보낸 내용이 너무 커요.');
  try {
    const t = await request.text();
    if (new TextEncoder().encode(t).length > MAX_BODY) return fail(x, 413, 'too_big', '보낸 내용이 너무 커요.');
    b = JSON.parse(t);
  } catch (_) { b = null; }
  if (!b || typeof b !== 'object') return fail(x, 400, 'bad_request', '보낸 내용을 읽지 못했어요.');
  if (b.action === 'search') return search(x, b);
  if (b.action === 'request') return request1(x, b);
  return fail(x, 400, 'bad_action', '알 수 없는 요청이에요.');
}

async function search(x, b) {
  const f = fieldsOf(b);
  if (!f.address || f.address.length < 2) return fail(x, 400, 'INVALID_SEARCH_INPUT', '주소를 확인해 주세요.', { missingFields: ['address'] });
  const r = await ask(x, 'POST', '/property-search', { address: f.address, ...(oneOf(f.kindCls, ['0', '1', '2', '3']) ? { kindCls: f.kindCls } : {}), ...(f.recordStatus ? { recordStatus: f.recordStatus } : {}) });
  if (!r.ok) return r.res;
  const L = (Array.isArray(r.j.results) ? r.j.results : []).filter(Boolean).map((v) => ({ uniqueNo: v.uniqueNo, address: v.address, kindCls: v.kindCls }));
  return json(x, { ok: true, totalCount: typeof r.j.totalCount === 'number' ? r.j.totalCount : L.length, results: L });
}

/** ★ 과금 — 등기고 POST /inquiries 를 부르는 곳은 저장소 전체에서 여기 한 곳뿐이다 */
async function request1(x, b) {
  if (b.confirm !== true) return fail(x, 400, 'confirm_required', '확인을 거치지 않은 요청이에요.');
  const v = inputOf(b);
  if (v.code) return fail(x, 400, v.code, v.error, v.missingFields ? { missingFields: v.missingFields } : {});
  const seat = await reserve(x, v.cost); if (seat.res) return seat.res;
  const log = (e) => note(x.env, { action: 'request', issueType: v.body.issueType, searchDiv: v.body.searchDiv, kindCls: v.body.kindCls || '', ...e });
  const bal = await balanceOf(x);
  if (!bal.ok) { await seat.undo(); return bal.res; }
  if (bal.balance < v.cost) {
    await seat.undo(); await log({ status: 'credit_short', balance: bal.balance });
    return fail(x, 402, 'credit_short', '등기고 잔액이 부족해요.', { balance: bal.balance, need: v.cost });
  }
  const r = await ask(x, 'POST', '/inquiries', v.body);
  if (!r.ok) {
    if (r.code !== 'upstream_error') await seat.undo();   /* 접수 전에 거절된 것만 되돌린다. 응답이 끊긴 것은 접수됐을 수 있어 센 채로 둔다 */
    await log({ status: r.code, balance: bal.balance });
    return r.code === 'upstream_error' ? fail(x, 502, 'upstream_error', '응답이 끊겨 접수 여부를 모릅니다 — 다시 누르기 전에 잔액을 먼저 확인해 주세요.') : r.res;
  }
  const i = r.j.inquiry && typeof r.j.inquiry === 'object' ? r.j.inquiry : {}, id = i.id || r.j.inquiryId, cost = typeof i.cost === 'number' ? i.cost : null;
  await log({ idMasked: maskId(id), status: String(i.status || ''), cost, balance: bal.balance });
  if (!id) return fail(x, 502, 'upstream_error', '접수 번호를 받지 못했어요 — 다시 누르기 전에 잔액을 먼저 확인해 주세요.');
  return json(x, { ok: true, id: String(id), inquiry: { ...trim(i), id: String(id) }, cost, ...(bal.balance < LOW ? { warn: '잔액 부족 — 충전 필요' } : {}) });
}
