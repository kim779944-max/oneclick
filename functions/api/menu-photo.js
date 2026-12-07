/**
 * KTS 원클릭 — 번개알바 스마트 오더 · 메뉴 사진 AI 생성  · POST /api/menu-photo
 *   { name: "간장 닭구이", desc: "달콤 짭조름한 간장 소스…" }
 * → { ok: true, model, mimeType: "image/png", data: "<base64>" }
 *   실패: { ok: false, code: "no_key" | "upstream_error" | "bad_request", message }
 *
 * 열쇠는 Cloudflare Pages 환경변수 GEMINI_API_KEY 에만 둔다(클라이언트 노출 금지).
 * 사진이 만들어지지 않으면 만들어진 척하지 않는다 — 화면이 샘플 사진으로 대체하고 그 사실을 알린다.
 */
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};
const MODELS = ['gemini-2.5-flash-image', 'gemini-2.5-flash-image-preview', 'gemini-3-pro-image-preview'];

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CORS },
  });
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function onRequestPost({ request, env }) {
  const key = env.GEMINI_API_KEY || env.GEMINI_KEY || env.GOOGLE_API_KEY;
  /* 실패도 200 + ok:false 로 돌려준다(브라우저 콘솔에 빨간 에러를 남기지 않게) */
  if (!key) return json({ ok: false, code: 'no_key', message: '사진 생성 열쇠가 없습니다' });
  let body;
  try { body = await request.json(); } catch (e) { return json({ ok: false, code: 'bad_request', message: 'JSON 본문이 필요합니다.' }, 400); }
  const name = String(body.name || '').trim().slice(0, 40);
  const desc = String(body.desc || '').trim().slice(0, 200);
  if (!name) return json({ ok: false, code: 'bad_request', message: '메뉴 이름이 필요합니다.' }, 400);

  const prompt = `한국 식당 메뉴판에 쓸 음식 사진 1장. 메뉴: "${name}". 설명: ${desc || '(없음)'}.
고급 음식 사진 촬영 스타일, 45도 각도, 자연광, 얕은 심도, 먹음직스럽고 김이 살짝 나는 모습, 깔끔한 그릇과 어두운 나무 테이블.
정사각 구도, 음식이 화면 중앙을 크게 채움. 글자·로고·워터마크·사람 손 없음.`;

  let lastErr = '';
  for (const model of MODELS) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '1:1' } },
        }),
      });
      if (!r.ok) { lastErr = 'upstream_' + r.status; continue; }
      const d = await r.json();
      const parts = (d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts) || [];
      const img = parts.find((p) => p.inlineData && p.inlineData.data);
      if (img) return json({ ok: true, model, mimeType: img.inlineData.mimeType || 'image/png', data: img.inlineData.data });
      lastErr = 'no_image';
    } catch (e) {
      lastErr = 'fetch_failed';
    }
  }
  /* Imagen(예측 API)도 한 번 시도 */
  for (const im of ['imagen-4.0-fast-generate-001', 'imagen-4.0-generate-001']) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${im}:predict?key=${encodeURIComponent(key)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ instances: [{ prompt }], parameters: { sampleCount: 1, aspectRatio: '1:1' } }),
      });
      if (!r.ok) { lastErr += ',' + im + '_' + r.status; continue; }
      const d = await r.json();
      const p = d.predictions && d.predictions[0];
      if (p && p.bytesBase64Encoded) return json({ ok: true, model: im, mimeType: p.mimeType || 'image/png', data: p.bytesBase64Encoded });
    } catch (e) { lastErr += ',' + im + '_fetch'; }
  }
  return json({ ok: false, code: lastErr.indexOf('429') >= 0 ? 'quota' : 'upstream_error', message: '사진을 만들지 못했습니다', detail: lastErr });
}
