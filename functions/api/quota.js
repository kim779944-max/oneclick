/**
 * KTS 원클릭 — 무료 횟수 서버 정본 (034 · 2026-12-18)
 * GET  /api/quota?k=<기기id>&p=<상품>   → {ok:true, used, left, max, day}
 * POST /api/quota {k, p}                 → 1 소모. 다 쓰면 {ok:false, code:'exhausted', left:0} (429)
 * 저장: KV 바인딩 QUOTA · 키 q:YYYY-MM-DD:상품:기기 + q:YYYY-MM-DD:상품:ip:IP (한국 날짜 — 자정에 새로 시작)
 *       expirationTtl 172800(2일).  기기 id를 지워도 같은 IP 칸이 남아 무제한이 되지 않는다.
 * 바인딩이 없으면 {ok:false, code:'no_store'} 200(visit.js 와 같게 — 콘솔 에러 0) → 페이지는 지금의 로컬 횟수로 폴백(깨지지 않음).
 * 바인딩 등록: Cloudflare → Workers & Pages → oneclick-4ex → Settings → Functions → KV namespace bindings → QUOTA
 */
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
const out = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json;charset=UTF-8', 'Cache-Control': 'no-store' } });
/* 상품별 하루 무료 횟수 — 지금 화면의 로컬 값과 같게 */
const MAX = { slope: 3, kakao: 3, diag: 3 };
/* 같은 IP 칸은 여럿이 한 와이파이를 쓰는 경우를 생각해 넉넉히 */
const IP_MULT = 4;
const TTL = 172800;

function kstDay() { return new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); }
function clean(v) { return String(v || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64); }
function keys(p, k, ip) { const d = kstDay(); return { d, dk: 'q:' + d + ':' + p + ':' + k, ik: 'q:' + d + ':' + p + ':ip:' + ip }; }
async function read(kv, p, k, ip) {
  const K = keys(p, k, ip);
  const [a, b] = await Promise.all([kv.get(K.dk), kv.get(K.ik)]);
  return { K, dev: +a || 0, ip: +b || 0 };
}
function view(p, r) {
  const max = MAX[p];
  /* 기기 칸이 정본 · 같은 IP 칸이 넉넉한 한도(max×IP_MULT)를 넘으면 기기 id를 바꿔도 막힌다 */
  const used = r.ip >= max * IP_MULT ? max : Math.min(max, r.dev);
  return { used, left: Math.max(0, max - used), max, day: r.K.d };
}
function args(sp) { return { p: clean(sp.p).toLowerCase(), k: clean(sp.k) }; }

export async function onRequestOptions() { return new Response(null, { status: 204, headers: CORS }); }

export async function onRequestGet({ request, env }) {
  const kv = env && env.QUOTA;
  if (!kv) return out({ ok: false, code: 'no_store' });
  const u = new URL(request.url);
  const { p, k } = args({ p: u.searchParams.get('p'), k: u.searchParams.get('k') });
  if (!MAX[p] || k.length < 6) return out({ ok: false, code: 'bad_request' }, 400);
  try {
    const r = await read(kv, p, k, request.headers.get('CF-Connecting-IP') || 'x');
    return out({ ok: true, ...view(p, r) });
  } catch (e) { return out({ ok: false, code: 'store_error' }, 503); }
}

export async function onRequestPost({ request, env }) {
  const kv = env && env.QUOTA;
  if (!kv) return out({ ok: false, code: 'no_store' });
  let b = {}; try { b = await request.json(); } catch (e) {}
  const { p, k } = args(b || {});
  if (!MAX[p] || k.length < 6) return out({ ok: false, code: 'bad_request' }, 400);
  try {
    const r = await read(kv, p, k, request.headers.get('CF-Connecting-IP') || 'x');
    const v = view(p, r);
    if (v.left <= 0) return out({ ok: false, code: 'exhausted', ...v }, 429);
    await Promise.all([
      kv.put(r.K.dk, String(r.dev + 1), { expirationTtl: TTL }),
      kv.put(r.K.ik, String(r.ip + 1), { expirationTtl: TTL })
    ]);
    r.dev += 1; r.ip += 1;
    return out({ ok: true, ...view(p, r) });
  } catch (e) { return out({ ok: false, code: 'store_error' }, 503); }
}
