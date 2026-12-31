/**
 * KTS 원클릭 — 대표님 전용 시험 발급 (732 · 2027-01-01 시야)
 *   GET  /api/issue-admin  + x-kts-master → {ok, ready, left}
 *   POST /api/issue-admin  + x-kts-master {doc, pnu, addr} → PDF
 * · 부를 때마다 업체 포인트가 빠진다. 대표님 로그인 표가 있어야만 열리고, 하루 ISSUE_ADMIN_MAX(기본 10)건까지만 뗀다
 * · 같은 땅·같은 서류를 하루 안에 다시 누르면 받아 둔 것을 준다(포인트 안 나감)
 * · 충전 장부(D1)와는 상관없다. 손님은 쓸 수 없다
 */
import { reply, no, sameSite, body } from './_ledger.js';
import { tokenScope } from './_master-token.js';
import { apick } from './issue.js';
const DOCS = ['land', 'map', 'bldg'], DAY = 86400;
const kvOf = (env) => env.DOC_KV || env.QUOTA || null;
const today = () => 'adm:n:' + new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
const maxOf = (env) => Math.max(0, +(env.ISSUE_ADMIN_MAX || 10) || 0);
const isAdmin = async (env, request) => { try { return (await tokenScope(env, request.headers.get('x-kts-master'))) === 'all'; } catch (_) { return false; } };
const send = (buf, again) => new Response(buf, { headers: { 'Content-Type': 'application/pdf', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-KTS-Again': again ? '1' : '0' } });

export async function onRequestGet({ request, env }) {
  if (!(await isAdmin(env, request))) return no(401, 'bad_token', '관리자 로그인이 필요해요.');
  const kv = kvOf(env);
  return reply({ ok: true, ready: !!(kv && env.APICK_API_KEY), left: kv ? Math.max(0, maxOf(env) - (+(await kv.get(today())) || 0)) : 0 });
}
export async function onRequestPost({ request, env }) {
  if (!sameSite(request)) return no(403, 'bad_origin', '이 사이트에서만 쓸 수 있어요.');
  if (!(await isAdmin(env, request))) return no(401, 'bad_token', '관리자 로그인이 필요해요.');
  const b = await body(request, 4096), kv = kvOf(env);
  if (!kv || !env.APICK_API_KEY) return no(503, 'no_key', '발급 업체 연결이 아직 안 됐어요.');
  const addr = String((b && b.addr) || '').replace(/\s+/g, ' ').trim();
  if (!b || !DOCS.includes(b.doc) || !/^\d{10}[12]\d{8}$/.test(String(b.pnu)) || addr.length < 5 || addr.length > 120) return no(400, 'bad_request', '필지나 서류가 올바르지 않아요.');
  const key = 'adm:doc:' + b.doc + ':' + b.pnu, busy = 'adm:busy:' + b.doc + ':' + b.pnu;
  const had = await kv.get(key, 'arrayBuffer'); if (had) return send(had, true);
  if (await kv.get(busy)) return no(409, 'busy', '이미 떼는 중이에요. 3분 뒤에 다시 해 주세요.');
  const n = +(await kv.get(today())) || 0;
  if (n >= maxOf(env)) return no(429, 'day_max', '오늘 시험 한도를 다 썼어요. 내일 다시 할 수 있어요.');
  await kv.put(busy, '1', { expirationTtl: 180 });
  await kv.put(today(), String(n + 1), { expirationTtl: 2 * DAY });   /* 실패해도 포인트가 빠질 수 있어 부르기 전에 센다 */
  let r; try { r = await apick(env, { doc: b.doc, pnu: b.pnu, addr }); } catch (_) { r = { bad: '발급처 연결이 끊김' }; }
  if (!r.pdf) return no(502, 'failed', (r.bad || '서류를 받지 못함') + '. 포인트가 조금 빠졌을 수 있어요.');   /* busy 는 남겨 연달아 누르는 것을 막는다 */
  try { await kv.put(key, r.pdf, { expirationTtl: DAY }); } catch (_) { }
  return send(r.pdf, false);
}
