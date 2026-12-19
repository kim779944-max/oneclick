/**
 * KTS /land/ 상담·소유자 제보 (042 · 563)
 * POST /api/land-lead { type:'consult'|'owner', page, name, phone, message, consent:true }
 *   → { ok:true } | { ok:false, code:'no_store'|'bad_name'|'bad_phone'|'too_long'|'no_consent'|'rate' } (200) | bad_type (400)
 * 저장: KV 바인딩 LEADS — 90일 뒤 자동 삭제(화면 동의 문구와 같다). 바인딩이 없으면 no_store.
 * 개인정보라서 목록을 돌려주는 GET 은 만들지 않는다. 응답에 받은 이름·번호를 싣지 않는다.
 */
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' };
const out = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json;charset=UTF-8', 'Cache-Control': 'no-store' } });
export const TTL = 90 * 86400;

/* IP당 분당 5회 — isolate 메모리(번호·내용은 담지 않음) */
const HITS = new Map();
function limited(ip) {
  const w = Math.floor(Date.now() / 60000), k = ip + ':' + w, n = (HITS.get(k) || 0) + 1; HITS.set(k, n);
  if (HITS.size > 5000) for (const key of HITS.keys()) if (!key.endsWith(':' + w)) HITS.delete(key);
  return n > 5;
}
async function hash(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].slice(0, 8).map((x) => x.toString(16).padStart(2, '0')).join(''); }

export async function onRequestOptions() { return new Response(null, { status: 204, headers: CORS }); }

export async function onRequestPost({ request, env }) {
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  if (limited(ip)) return out({ ok: false, code: 'rate' });
  let b;
  try { b = await request.json(); } catch { return out({ ok: false, code: 'bad_type' }, 400); }
  if (!b || !['consult', 'owner'].includes(b.type)) return out({ ok: false, code: 'bad_type' }, 400);
  if (String(b.website || '').trim()) return out({ ok: true });          /* 숨은 칸을 채운 자동 등록 */
  const name = String(b.name || '').trim(), phone = String(b.phone || '').replace(/[-.\s]/g, ''), message = String(b.message || '').trim();
  if (!name || name.length > 30) return out({ ok: false, code: 'bad_name' });
  if (!/^01[016789]\d{7,8}$/.test(phone)) return out({ ok: false, code: 'bad_phone' });
  if (message.length > 500) return out({ ok: false, code: 'too_long' });
  if (b.consent !== true) return out({ ok: false, code: 'no_consent' });
  if (!env || !env.LEADS) return out({ ok: false, code: 'no_store' });
  const at = new Date().toISOString(), page = /^\/land\/[\w\-/]*$/.test(String(b.page || '')) ? b.page : '/land/';
  try {
    await env.LEADS.put(`lead:${at.slice(0, 10)}:${Date.now()}-${crypto.randomUUID().slice(0, 8)}`, JSON.stringify({ type: b.type, page, name, phone, message, at, ip: await hash(at.slice(0, 10) + ip) }), { expirationTtl: TTL });
  } catch { return out({ ok: false, code: 'no_store' }); }
  return out({ ok: true });
}
