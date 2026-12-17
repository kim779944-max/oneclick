/**
 * KTS 원클릭 — 좌표 → 지번 (014 · 2026-12-12)
 * GET /api/jibun?lat=37.8319&lon=127.3668
 *   → 200 {ok:true, text, jibun, full, via:"vworld"|"osm"}
 *   → 200 {ok:false, code:"notfound"|"upstream_403"|"upstream_timeout"|...}   (실패도 200 — 콘솔 빨간 줄 0)
 *   → 400 {ok:false, code:"bad_point"}
 * 1순위 브이월드 역지오코딩(type=PARCEL) · 2순위 Nominatim(법정리까지).
 * 키는 서버 환경변수 → 기존 코드 상수(bizcard/gongbu.js 와 같은 값). 응답·로그에 키·좌표를 남기지 않는다.
 */
/* 034 — 키는 서버 환경변수(VWORLD_KEY)에서만 읽는다. 저장소에 값 금지 */
const VW_DEF = '';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Expose-Headers': 'Content-Type, Content-Length'
};
const put = (o, s, cache) => new Response(JSON.stringify(o), {
  status: s || 200,
  headers: { ...CORS, 'Content-Type': 'application/json;charset=UTF-8', 'Cache-Control': cache || 'no-store' }
});

export async function onRequestOptions() { return new Response(null, { status: 204, headers: CORS }); }

async function getJSON(url, headers, ms) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms || 6000);
  try {
    const r = await fetch(url, { headers, signal: ac.signal, cf: { cacheTtl: 86400 } });
    if (!r.ok) return { err: 'upstream_' + r.status };
    const txt = await r.text();
    try { return { j: JSON.parse(txt) }; } catch (e) { return { err: 'upstream_bad' }; }
  } catch (e) {
    return { err: e && e.name === 'AbortError' ? 'upstream_timeout' : 'upstream_fail' };
  } finally { clearTimeout(t); }
}

/* 브이월드 결과에서 번지(법정리 뒤) 잘라내기 */
function bunjiOf(res) {
  /* text 꼬리가 1순위 ("… 신하리 산 102") — structure.level5 는 "산102임" 처럼 지목이 붙어 온다 */
  const toks = String((res && res.text) || '').trim().split(/\s+/);
  const last = toks[toks.length - 1] || '';
  if (/^\d+(-\d+)?$/.test(last)) return (toks[toks.length - 2] === '산' ? '산 ' : '') + last;
  const l5 = String((res && res.structure && res.structure.level5) || '').trim();
  const m = l5.match(/^(산)?\s*(\d+(?:-\d+)?)/);
  return m ? (m[1] ? '산 ' : '') + m[2] : '';
}

async function viaVworld(lat, lon, key) {
  const url = 'https://api.vworld.kr/req/address?service=address&request=getAddress&version=2.0&crs=epsg:4326'
    + '&format=json&type=PARCEL&zipcode=false&simple=false'
    + '&point=' + lon + ',' + lat + '&key=' + encodeURIComponent(key) + '&domain=autooneclick.com';
  let g = await getJSON(url, { 'User-Agent': UA, 'Referer': 'https://autooneclick.com/', 'Accept': 'application/json' }, 6000);
  if (g.err && /^upstream_(5\d\d|fail)$/.test(g.err)) {
    g = await getJSON(url.replace('https://', 'http://'), { 'User-Agent': UA, 'Referer': 'https://autooneclick.com/' }, 5000);
  }
  if (g.err) return { ok: false, code: g.err };
  const resp = g.j && g.j.response;
  if (!resp) return { ok: false, code: 'upstream_bad' };
  if (resp.status === 'NOT_FOUND') return { ok: false, code: 'notfound' };
  if (resp.status !== 'OK') return { ok: false, code: 'upstream_' + String((resp.error && resp.error.code) || resp.status || 'err').toLowerCase() };
  const res = resp.result && resp.result[0];
  if (!res || !res.text) return { ok: false, code: 'notfound' };
  const jb = bunjiOf(res);
  return { ok: true, text: String(res.text).trim(), jibun: jb, full: !!jb, via: 'vworld' };
}

async function viaOsm(lat, lon) {
  const url = 'https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&accept-language=ko'
    + '&lat=' + lat + '&lon=' + lon;
  const g = await getJSON(url, { 'User-Agent': 'KTS-oneclick-jibun/1.0 (+https://autooneclick.com/photo-jibeon/)', 'Accept': 'application/json' }, 6000);
  if (g.err) return { ok: false, code: g.err };
  const a = (g.j && g.j.address) || {};
  const parts = [a.province || a.state, a.county || a.city, a.town || a.suburb || a.borough, a.village || a.neighbourhood || a.quarter].filter(Boolean);
  let text = parts.join(' ');
  const hn = a.house_number ? String(a.house_number) : '';
  if (hn) text += ' ' + hn;
  if (!text) text = String((g.j && g.j.display_name) || '').split(',').map((x) => x.trim()).filter((x) => x && !/^\d{5}$/.test(x) && x !== '대한민국').reverse().join(' ');
  if (!text) return { ok: false, code: 'notfound' };
  return { ok: true, text, jibun: hn, full: !!hn, via: 'osm' };
}

export async function onRequestGet({ request, env }) {
  const sp = new URL(request.url).searchParams;
  const la = parseFloat(sp.get('lat')), lo = parseFloat(sp.get('lon'));
  if (!isFinite(la) || !isFinite(lo) || la < -90 || la > 90 || lo < -180 || lo > 180) return put({ ok: false, code: 'bad_point' }, 400);
  const lat = la.toFixed(5), lon = lo.toFixed(5);
  const key = (env && (env.VWORLD_KEY || env.VWORLD_API_KEY)) || VW_DEF;
  let first = { ok: false, code: 'no_key' };
  if (key) { try { first = await viaVworld(lat, lon, key); } catch (e) { first = { ok: false, code: 'upstream_fail' }; } }
  if (first.ok) return put(first, 200, 'public, max-age=86400');
  let second = null;
  try { second = await viaOsm(lat, lon); } catch (e) { second = { ok: false, code: 'upstream_fail' }; }
  if (second.ok) return put({ ...second, vw: first.code }, 200, 'public, max-age=86400');
  return put({ ok: false, code: first.code || second.code || 'notfound' }, 200);
}
