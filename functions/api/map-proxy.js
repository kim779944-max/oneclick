/**
 * KTS 원클릭 — 지도 이미지 프록시 (011 · 2026-12-11)
 * 브이월드 위성·지적 이미지를 캔버스(PNG)에 담기 위한 이미지 프록시.
 * GET /api/map-proxy?url=<encodeURIComponent(https://api.vworld.kr/req/image?…&format=png…)>
 *   → 원본 이미지 + Access-Control-Allow-Origin:* + Cache-Control(7일)
 * 호스트·경로 화이트리스트 밖은 403 (오픈 프록시 금지) · 비밀값 없음(브이월드 URL에 실린 기존 키가 그대로 지나간다)
 */
const ALLOW = [
  { host: 'api.vworld.kr', path: /^\/req\/image$/ },
  { host: 'xdworld.vworld.kr', path: /^\/(vmap|wmts)\// }
];
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Expose-Headers': 'Content-Type, Content-Length'
};
const put = (o, s) => new Response(JSON.stringify(o), {
  status: s, headers: { ...CORS, 'Content-Type': 'application/json;charset=UTF-8', 'Cache-Control': 'no-store' }
});

export async function onRequestOptions() { return new Response(null, { status: 204, headers: CORS }); }

export async function onRequestGet({ request }) {
  const raw = new URL(request.url).searchParams.get('url') || '';
  if (!raw || raw.length > 2048) return put({ ok: false, code: 'bad_url' }, 400);
  let u; try { u = new URL(raw); } catch (e) { return put({ ok: false, code: 'bad_url' }, 400); }
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return put({ ok: false, code: 'bad_url' }, 400);
  const host = u.hostname.toLowerCase();
  const rule = ALLOW.find((r) => r.host === host && r.path.test(u.pathname));
  if (!rule) return put({ ok: false, code: 'host_not_allowed' }, 403);
  if (host === 'api.vworld.kr'
      && (u.searchParams.get('service') !== 'image' || u.searchParams.get('request') !== 'getmap'))
    return put({ ok: false, code: 'bad_url' }, 400);

  let r;
  try {
    /* 요청 헤더(쿠키·인증)는 위로 넘기지 않는다 */
    r = await fetch(u.toString(), { method: 'GET', redirect: 'follow', cf: { cacheTtl: 604800, cacheEverything: true } });
  } catch (e) { return put({ ok: false, code: 'upstream_fetch' }, 502); }
  const ct = r.headers.get('Content-Type') || '';
  if (!r.ok || !/^image\//i.test(ct)) return put({ ok: false, code: 'upstream_' + r.status }, 502);
  if (+(r.headers.get('Content-Length') || 0) > 4 * 1024 * 1024) return put({ ok: false, code: 'too_large' }, 502);
  return new Response(r.body, {
    status: 200,
    headers: { ...CORS, 'Content-Type': ct, 'Cache-Control': 'public, max-age=604800, immutable' }
  });
}
