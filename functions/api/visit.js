/**
 * KTS 원클릭 — 앱별 방문수 (454 · 2026-12-08)
 * POST /api/visit {app:'slope', path:'/slope/'}  → 앱 키별 오늘·누적 +1
 * GET  /api/visit?list=1                          → 앱별 오늘/어제/7일/누적 합계(숫자만, 개인정보 없음)
 * 저장소: Cloudflare KV 바인딩 VISITS  (키: d:YYYY-MM-DD:app , t:app — 날짜는 한국 시각)
 * 바인딩이 없으면 {ok:false, code:'no_store'} 를 200 으로 돌려준다 — 페이지는 절대 깨지지 않는다.
 * 바인딩 등록: Cloudflare 대시보드 → Workers & Pages → oneclick-4ex → Settings → Functions
 *             → KV namespace bindings → 변수 이름 VISITS → 저장 → 재배포
 * 집계 제외: 봇 UA(bot|crawl|spider|preview) · 로컬호스트 · admin 표시(클라이언트가 ?admin=1·ceo/·ops/ 에서 보내지 않음)
 */
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
const out = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json;charset=UTF-8', 'Cache-Control': 'no-store' } });
const APPS = ['home', 'slope', 'realty', 'listing', 'legal', 'regi', 'sender', 'viewer', 'nfc', 'petmind'];
const BOT = /bot|crawl|spider|preview|slurp|facebookexternalhit|headless/i;
function kstDay(offset = 0) { const d = new Date(Date.now() + 9 * 3600e3 - offset * 86400e3); return d.toISOString().slice(0, 10); }

export async function onRequestOptions() { return new Response(null, { status: 204, headers: CORS }); }

export async function onRequestPost({ request, env }) {
  const kv = env.VISITS;
  if (!kv) return out({ ok: false, code: 'no_store' });
  const ua = request.headers.get('User-Agent') || '';
  if (BOT.test(ua)) return out({ ok: false, code: 'skip_bot' });
  const ref = request.headers.get('Origin') || request.headers.get('Referer') || '';
  if (/\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(ref)) return out({ ok: false, code: 'skip_local' });
  let b = {}; try { b = await request.json(); } catch (_) {}
  const app = String(b.app || '').toLowerCase();
  if (APPS.indexOf(app) < 0) return out({ ok: false, code: 'bad_app' }, 400);
  if (b.admin) return out({ ok: false, code: 'skip_admin' });
  const dk = 'd:' + kstDay() + ':' + app, tk = 't:' + app;
  try {
    const [d, t] = await Promise.all([kv.get(dk), kv.get(tk)]);
    const nd = (+d || 0) + 1, nt = (+t || 0) + 1;
    await Promise.all([kv.put(dk, String(nd), { expirationTtl: 60 * 60 * 24 * 400 }), kv.put(tk, String(nt))]);
    return out({ ok: true, app, today: nd, total: nt });
  } catch (e) { return out({ ok: false, code: 'store_error' }); }
}

export async function onRequestGet({ request, env }) {
  const kv = env.VISITS;
  if (!kv) return out({ ok: false, code: 'no_store', apps: APPS });
  const url = new URL(request.url);
  if (!url.searchParams.get('list')) return out({ ok: false, code: 'bad_request' }, 400);
  const days = [0, 1, 2, 3, 4, 5, 6].map((i) => kstDay(i));
  try {
    const rows = await Promise.all(APPS.map(async (app) => {
      const vals = await Promise.all(days.map((d) => kv.get('d:' + d + ':' + app)));
      const total = +(await kv.get('t:' + app)) || 0;
      const seven = vals.map((v) => +v || 0);
      return { app, today: seven[0], yesterday: seven[1], week: seven.reduce((a, c) => a + c, 0), days: seven.slice().reverse(), total };
    }));
    return out({ ok: true, day: days[0], days: days.slice().reverse(), rows });
  } catch (e) { return out({ ok: false, code: 'store_error' }); }
}
