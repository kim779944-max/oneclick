/**
 * KTS 원클릭 — 공공 데이터 프록시 (지시서큐 034 · P0-4 · 2026-12-18)
 * 브라우저에 있던 브이월드·공공데이터포털 열쇠를 서버(환경변수)로 옮기기 위한 통로.
 *
 *   GET /api/gov-proxy?u=<encodeURIComponent(원래 URL)>[&callback=fn]
 *     → 원문 JSON 그대로(가공 없음) · callback 이 있으면 fn(<json>) (JSONP — /kakao/ K.vw 호환)
 *   GET /api/gov-proxy?status=1   (vwOpen — 서버→브이월드 통로가 열린 걸 확인한 뒤 환경변수 VWORLD_PROXY_OPEN=1 을 넣으면 브라우저가 브이월드도 프록시로 부른다)
 *     → {ok:true, vw:<VWORLD_KEY 있음>, dg:<DATA_GO_KR_KEY 있음>}  (값은 절대 돌려주지 않는다)
 *
 * · 호스트+경로 화이트리스트 밖은 403 (오픈 프록시 금지 — map-proxy.js 와 같은 원칙)
 * · 들어온 URL 의 key / serviceKey 는 지우고 서버 환경변수(context.env.VWORLD_KEY · DATA_GO_KR_KEY)로 바꿔 끼운다
 * · 이 파일에 열쇠 문자열 0건. wrangler.toml · .env 도 커밋하지 않는다
 * · 실패는 200 으로 감싸지 않는다 — 클라이언트가 '미확인 — 다시 시도'(033)를 그릴 수 있게
 * · 캐시: cf.cacheTtl — 필지·용도지역·토지특성 86400 · 건축물대장·실거래 3600 (같은 지번 반복 조회가 쿼터를 두 번 먹지 않게)
 */
const ALLOW = [
  { host: 'api.vworld.kr', path: /^\/req\/data$/, key: 'vw', ttl: 86400 },
  { host: 'api.vworld.kr', path: /^\/req\/address$/, key: 'vw', ttl: 86400 },
  { host: 'api.vworld.kr', path: /^\/ned\/data\/(getLandCharacteristics|getLandUseAttr|getLandMoveAttr|ladfrlList|getIndvdLandPriceAttr|getPossessionAttr)$/, key: 'vw', ttl: 86400 },
  { host: 'api.vworld.kr', path: /^\/req\/image$/, key: 'vw', ttl: 604800, image: true },
  { host: 'apis.data.go.kr', path: /^\/1613000\/BldRgstHubService\/(getBrTitleInfo|getBrRecapTitleInfo|getBrExposPubuseAreaInfo|getBrExposInfo|getBrFlrOulnInfo|getBrBasisOulnInfo|getBrJijiguInfo|getBrAtchJibunInfo)$/, key: 'dg', ttl: 3600 },
  { host: 'apis.data.go.kr', path: /^\/1613000\/RTMSDataSvc[A-Za-z0-9]+\/getRTMSDataSvc[A-Za-z0-9]+$/, key: 'dg', ttl: 3600 },
  /* gongbu 상권정보(소상공인시장진흥공단) — 같은 공공데이터포털 키 */
  { host: 'apis.data.go.kr', path: /^\/B553077\/api\/open\/sdsc2\/[A-Za-z]+$/, key: 'dg', ttl: 86400 }
];
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Expose-Headers': 'Content-Type, Content-Length, X-KTS-Cache'
};
const CB_RE = /^[A-Za-z_$][\w$.]{0,63}$/;

function put(o, s, cb) {
  const body = JSON.stringify(o);
  return new Response(cb ? cb + '(' + body + ');' : body, {
    status: s,
    headers: { ...CORS, 'Content-Type': cb ? 'application/javascript;charset=UTF-8' : 'application/json;charset=UTF-8', 'Cache-Control': 'no-store' }
  });
}

export async function onRequestOptions() { return new Response(null, { status: 204, headers: CORS }); }

export async function onRequestGet({ request, env }) {
  const q = new URL(request.url).searchParams;
  const cbRaw = q.get('callback') || '';
  const cb = CB_RE.test(cbRaw) ? cbRaw : '';
  if (q.get('status')) return put({ ok: true, vw: !!(env && env.VWORLD_KEY), vwOpen: !!(env && env.VWORLD_PROXY_OPEN), dg: !!(env && env.DATA_GO_KR_KEY) }, 200, cb);
  /* 통로 점검 — 열쇠 없이 고정 주소 한 번만 두드려 '서버 → 원천'이 열려 있는지(HTTP 상태만) 본다 */
  const probe = q.get('probe');
  if (probe === 'vw' || probe === 'dg') {
    const t = probe === 'vw' ? 'https://api.vworld.kr/req/address?service=address&request=getcoord&version=2.0&type=parcel&address=x&format=json'
      : 'https://apis.data.go.kr/1613000/BldRgstHubService/getBrTitleInfo?sigunguCd=11230&bjdongCd=10600&_type=json&numOfRows=1&pageNo=1';
    try {
      const pr = await fetch(t, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0', 'Referer': 'https://autooneclick.com/' }, signal: AbortSignal.timeout(10000) });
      return put({ ok: pr.status < 500, probe, status: pr.status }, 200, cb);
    } catch (e) { return put({ ok: false, probe, status: 0 }, 200, cb); }
  }

  const raw = q.get('u') || '';
  if (!raw || raw.length > 4096) return put({ ok: false, code: 'bad_url' }, 400, cb);
  let u; try { u = new URL(raw); } catch (e) { return put({ ok: false, code: 'bad_url' }, 400, cb); }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password || u.port) return put({ ok: false, code: 'bad_url' }, 400, cb);
  u.protocol = 'https:';
  const host = u.hostname.toLowerCase();
  const rule = ALLOW.find((r) => r.host === host && r.path.test(u.pathname));
  if (!rule) return put({ ok: false, code: 'host_not_allowed' }, 403, cb);

  /* 옛 열쇠가 지나가지도 않게 지우고 서버 열쇠로 */
  const secret = rule.key === 'vw' ? (env && env.VWORLD_KEY) : (env && env.DATA_GO_KR_KEY);
  if (!secret) return put({ ok: false, code: 'no_key' }, 503, cb);
  let target;
  if (rule.key === 'vw') {
    u.searchParams.delete('key'); u.searchParams.delete('callback');
    u.searchParams.set('key', secret);
    if (!u.searchParams.get('domain')) u.searchParams.set('domain', 'autooneclick.com');
    target = u.toString();
  } else {
    u.searchParams.delete('serviceKey'); u.searchParams.delete('ServiceKey');
    const qs = u.searchParams.toString();
    /* 공공데이터포털 '인코딩 키'(이미 % 가 들어 있음)는 다시 인코딩하지 않는다 */
    const sk = /%[0-9A-Fa-f]{2}/.test(secret) ? secret : encodeURIComponent(secret);
    target = u.origin + u.pathname + '?serviceKey=' + sk + (qs ? '&' + qs : '');
  }

  const H = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
    'Referer': 'https://autooneclick.com/', 'Accept': rule.image ? 'image/png,image/*;q=0.9,*/*;q=0.5' : 'application/json,text/plain,*/*' };
  /* 2026-12-24 시야 — 정부 서버가 가끔 200 에 빈 본문을 주는데 그것이 1시간 캐시에 남아 다시 눌러도 계속 비었다.
     빈 답·5xx·시간 초과면 캐시를 비껴 최대 4번까지 다시 받는다(_r 는 캐시 이름만 바꾸는 값). 4xx 는 다시 묻지 않는다 */
  let r = null, text = '', code = 'upstream_fetch';
  const ask = async (i) => {
    const x = await fetch(target + (i ? '&_r=' + i : ''), { method: 'GET', redirect: 'follow', headers: H, signal: AbortSignal.timeout(15000 - i * 2000), cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': rule.ttl, '300-599': -1 } } });
    if (!x.ok) { const e = new Error('upstream_' + x.status); e.stop = x.status < 500 && x.status !== 429; throw e; }
    if (rule.image) return { r: x, t: '' };
    const t = await x.text(); if (!t.trim()) throw new Error('upstream_empty');
    return { r: x, t };
  };
  /* 답이 2초 넘게 없으면 기다리던 것은 그대로 두고 한 번 더 묻는다. 먼저 온 멀쩡한 답을 쓴다 */
  const got = await new Promise((done) => {
    let n = 0, live = 0, over = false, timer = null; const max = rule.image ? 1 : 4;
    const end = (v) => { if (!over) { over = true; clearTimeout(timer); done(v); } };
    const next = () => {
      if (over || n >= max) return;
      const i = n++; live++; clearTimeout(timer); if (n < max) timer = setTimeout(next, 2000);
      ask(i).then(end, (e) => { live--; code = /^upstream_/.test(e && e.message) ? e.message : 'upstream_fetch'; if (e && e.stop) return end(null); if (n < max) { clearTimeout(timer); timer = setTimeout(next, 250); } else if (!live) end(null); });
    };
    next();
  });
  if (got) { r = got.r; text = got.t; }
  if (!r) return put({ ok: false, code }, 502, cb);
  const ct = r.headers.get('Content-Type') || '';
  const hit = r.headers.get('CF-Cache-Status') || '';
  if (rule.image) {
    if (!/^image\//i.test(ct)) return put({ ok: false, code: 'upstream_not_image' }, 502, cb);
    return new Response(r.body, { status: 200, headers: { ...CORS, 'Content-Type': ct, 'Cache-Control': 'public, max-age=604800', 'X-KTS-Cache': hit } });
  }
  if (cb) return new Response(cb + '(' + text + ');', { status: 200, headers: { ...CORS, 'Content-Type': 'application/javascript;charset=UTF-8', 'Cache-Control': 'no-store', 'X-KTS-Cache': hit } });
  return new Response(text, { status: 200, headers: { ...CORS, 'Content-Type': /json/i.test(ct) ? 'application/json;charset=UTF-8' : (ct || 'text/plain;charset=UTF-8'), 'Cache-Control': 'public, max-age=300', 'X-KTS-Cache': hit } });
}
