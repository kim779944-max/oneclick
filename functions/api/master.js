/**
 * KTS 원클릭 — 마스터 PIN 서버 검증 (034 · 2026-12-18)
 * POST /api/master {pin}      → 맞으면 {ok:true, token, exp}  · 틀리면 {ok:false, code:'bad_pin', left}
 * GET  /api/master?token=…    → {ok:true|false}  (토큰 유효 확인)
 * GET  /api/master?status=1   → {ok:true, ready:true|false}  (서버에 PIN이 등록됐는지만 — 값은 절대 돌려주지 않음)
 * 비밀값: Cloudflare Pages → Settings → Environment variables → MASTER_PIN (저장소에 값 금지)
 * 실패 제한: 같은 IP 5회/10분 — KV(QUOTA 또는 VISITS) 바인딩이 있으면 KV, 없으면 이 인스턴스 메모리.
 * 토큰: HMAC-SHA256(MASTER_PIN, "m:"+만료시각) — 서버에 상태를 남기지 않는다. 30일 유효.
 */
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
const out = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json;charset=UTF-8', 'Cache-Control': 'no-store' } });
const MAX_FAIL = 5, WIN = 600, TTL_DAYS = 30;
const mem = new Map();

function ipOf(request) { return request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For') || 'x'; }
function store(env) { return env.QUOTA || env.VISITS || null; }
async function fails(env, ip) {
  const kv = store(env), k = 'mf:' + ip;
  if (kv) { try { return +(await kv.get(k)) || 0; } catch (e) {} }
  const m = mem.get(k); return m && m.until > Date.now() ? m.n : 0;
}
async function addFail(env, ip, n) {
  const kv = store(env), k = 'mf:' + ip;
  if (kv) { try { await kv.put(k, String(n), { expirationTtl: WIN }); return; } catch (e) {} }
  mem.set(k, { n, until: Date.now() + WIN * 1000 });
}
async function clearFail(env, ip) {
  const kv = store(env), k = 'mf:' + ip;
  if (kv) { try { await kv.delete(k); } catch (e) {} }
  mem.delete(k);
}
async function hmac(secret, msg) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
/* 길이가 같을 때만 비교 · 글자마다 다 돌아 시간 차이를 줄인다 */
function same(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
async function makeToken(pin) {
  const exp = Date.now() + TTL_DAYS * 86400e3;
  return { token: exp + '.' + (await hmac(pin, 'm:' + exp)), exp };
}
async function checkToken(pin, t) {
  const m = /^(\d{13})\.([0-9a-f]{64})$/.exec(String(t || ''));
  if (!m || +m[1] < Date.now()) return false;
  return same(m[2], await hmac(pin, 'm:' + m[1]));
}

export async function onRequestOptions() { return new Response(null, { status: 204, headers: CORS }); }

export async function onRequestGet({ request, env }) {
  const sp = new URL(request.url).searchParams;
  const pin = env && env.MASTER_PIN;
  if (sp.get('status')) return out({ ok: true, ready: !!pin });
  if (!pin) return out({ ok: false, code: 'no_pin' });   // 200 — 페이지는 이 기기 비교로 폴백(콘솔 에러 0)
  return out({ ok: await checkToken(pin, sp.get('token')) });
}

export async function onRequestPost({ request, env }) {
  const pin = env && env.MASTER_PIN;
  if (!pin) return out({ ok: false, code: 'no_pin' });   // 200 — 페이지는 이 기기 비교로 폴백(콘솔 에러 0)
  const ip = ipOf(request);
  const n = await fails(env, ip);
  if (n >= MAX_FAIL) return out({ ok: false, code: 'locked', wait: WIN }, 429);
  let b = {}; try { b = await request.json(); } catch (e) {}
  const code = String((b && b.pin) || '').replace(/\D/g, '').slice(0, 12);
  if (!code || !same(code, String(pin))) {
    await addFail(env, ip, n + 1);
    const left = Math.max(0, MAX_FAIL - n - 1);
    return out({ ok: false, code: left ? 'bad_pin' : 'locked', left, wait: left ? 0 : WIN }, left ? 401 : 429);
  }
  await clearFail(env, ip);
  return out({ ok: true, ...(await makeToken(String(pin))) });
}
