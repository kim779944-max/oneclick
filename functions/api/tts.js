/**
 * KTS 원클릭 — 더통역 v1.2 · 좌우 분리용 음성 파일  · GET /api/tts?lang=ko&q=안녕하세요
 * → audio/mpeg (mp3)  — 실패: 200 + JSON { ok:false, code } (콘솔에 빨간 에러를 남기지 않게)
 *
 * 왜 필요한가: 브라우저 기본 음성(speechSynthesis)은 왼쪽/오른쪽 귀를 고를 수 없다.
 * 소리를 '파일'로 받아야 Web Audio StereoPannerNode 로 한쪽 귀에만 보낼 수 있다.
 * 열쇠 없음(무료 음성 변환). 문장은 180자 단위로 나눠 받은 뒤 이어 붙인다.
 */
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};
const LANGS = new Set(['ko', 'en', 'ja', 'zh-CN', 'zh-TW', 'vi', 'th', 'es']);

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CORS },
  });
}

/* 문장 부호에서 끊어 180자 이하 조각으로 */
function chunks(text, max = 180) {
  const out = [];
  let rest = text;
  while (rest.length > max) {
    let cut = -1;
    for (const p of ['. ', '? ', '! ', '。', '？', '！', ', ', '，', '、', ' ']) {
      const i = rest.lastIndexOf(p, max);
      if (i > max * 0.4) { cut = i + p.length; break; }
    }
    if (cut < 0) cut = max;
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut);
  }
  if (rest.trim()) out.push(rest.trim());
  return out.filter(Boolean);
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function onRequestGet({ request }) {
  const u = new URL(request.url);
  const q = String(u.searchParams.get('q') || '').replace(/\s+/g, ' ').trim().slice(0, 600);
  let lang = String(u.searchParams.get('lang') || 'ko').trim();
  if (!LANGS.has(lang)) lang = lang.slice(0, 2);
  if (!LANGS.has(lang)) return json({ ok: false, code: 'bad_lang' });
  if (!q) return json({ ok: false, code: 'bad_request' });

  const parts = [];
  try {
    for (const piece of chunks(q)) {
      const url = 'https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=' +
        encodeURIComponent(lang) + '&q=' + encodeURIComponent(piece);
      const r = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
          'Referer': 'https://translate.google.com/',
        },
      });
      const ct = r.headers.get('content-type') || '';
      if (!r.ok || !/audio|mpeg|octet/.test(ct)) return json({ ok: false, code: 'upstream_' + r.status });
      parts.push(new Uint8Array(await r.arrayBuffer()));
    }
  } catch (e) {
    return json({ ok: false, code: 'upstream_error' });
  }
  const total = parts.reduce((n, p) => n + p.length, 0);
  const buf = new Uint8Array(total);
  let off = 0;
  for (const p of parts) { buf.set(p, off); off += p.length; }
  return new Response(buf, {
    status: 200,
    headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'public, max-age=86400', ...CORS },
  });
}
