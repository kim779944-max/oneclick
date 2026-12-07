/**
 * KTS 원클릭 — 더복원 AI 자동 판독 서버 다리
 * POST /api/restore  { image: "<base64 또는 dataURL>", mimeType?: "image/jpeg" }
 * → { ok: true, model, lines: [{ box_2d:[ymin,xmin,ymax,xmax], text, text_color, bg_color, font_weight, align, conf }] }
 *
 * 열쇠는 Cloudflare Pages 환경변수 GEMINI_API_KEY 에만 둔다.
 * 이 파일에는 열쇠를 절대 쓰지 않는다(공개 저장소).
 */

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};

const MODELS = ['gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-flash-latest'];

const PROMPT = `이 문서 사진에서 보이는 모든 글자를 '줄' 단위로 읽어 JSON으로만 답하세요.

[글자 읽기]
- 흐려서 일부가 뭉개졌더라도 계약서·법률·부동산·영수증 문맥에서 가장 그럴듯한 정상 한국어·숫자·용어로 바로잡아 적으세요. (예: 임대차, 임대보증금, 월차임, 전용면적, 관리비, 부가가치세 별도, 2025.06.05.)
- 외계어, 깨진 한자, 뜻 없는 자모 나열(예: ㅁㄴㅇ, 己卜)은 절대 출력하지 마세요. 정말 읽을 수 없으면 그 항목은 만들지 마세요.
- 확신이 낮으면 가장 비슷한 정상 글자로 적고 conf를 0.5 아래로 낮추세요.

[상자]
- box_2d: 그 글자 줄을 감싸는 사각형 [ymin, xmin, ymax, xmax]. 이미지 전체를 0~1000으로 정규화한 정수.
- 첫 글자의 왼쪽 끝부터 마지막 글자의 오른쪽 끝까지, 글자 잉크가 닿는 범위를 여백 없이 정확히 감싸세요. 글자 일부가 상자 밖으로 나가면 안 됩니다(조금 넉넉한 쪽이 좋습니다).

[색·굵기]
- text_color: 그 글자의 색(#RRGGBB).
- bg_color: 그 글자 바로 뒤 셀·판의 바탕색(#RRGGBB). 글자색이 아니라 바탕색입니다. 표의 파란 머리글은 그 파란색, 흰 칸은 흰색.
- font_weight: 제목·표 머리글·굵게 보이는 글자는 반드시 bold, 조금 굵으면 medium, 나머지는 regular.
- align: 줄 안에서 글자가 놓인 위치 left | center | right.
- conf: 0~1 읽기 확신도.

표·선·도장·사진은 옮겨 적지 말고 그 안의 글자만 읽으세요. 세로쓰기 글자는 실제 방향대로 읽으세요.`;


const SCHEMA = {
  type: 'object',
  properties: {
    lines: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          box_2d: { type: 'array', items: { type: 'integer' }, minItems: 4, maxItems: 4 },
          text: { type: 'string' },
          text_color: { type: 'string' },
          bg_color: { type: 'string' },
          font_weight: { type: 'string', enum: ['regular', 'medium', 'bold'] },
          align: { type: 'string', enum: ['left', 'center', 'right'] },
          conf: { type: 'number' },
        },
        required: ['box_2d', 'text', 'font_weight', 'align', 'conf', 'text_color', 'bg_color'],
        propertyOrdering: ['box_2d', 'text', 'text_color', 'bg_color', 'font_weight', 'align', 'conf'],
      },
    },
  },
  required: ['lines'],
  propertyOrdering: ['lines'],
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CORS },
  });
}

function cleanBase64(s) {
  if (typeof s !== 'string' || !s) return '';
  const i = s.indexOf(',');
  return (i >= 0 ? s.slice(i + 1) : s).replace(/\s+/g, '');
}

async function askGemini(key, model, b64, mime) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;
  const body = {
    contents: [
      {
        role: 'user',
        parts: [{ text: PROMPT }, { inlineData: { mimeType: mime, data: b64 } }],
      },
    ],
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: SCHEMA,
      temperature: 0.1,
      maxOutputTokens: 16384,
    },
  };
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await r.text();
  if (!r.ok) {
    const err = new Error(`upstream_${r.status}`);
    err.detail = text.slice(0, 400);
    err.status = r.status;
    throw err;
  }
  const d = JSON.parse(text);
  const cand = (d.candidates && d.candidates[0]) || {};
  const raw = ((cand.content && cand.content.parts) || []).map((p) => p.text || '').join('');
  if (!raw) {
    const err = new Error('empty_answer');
    err.detail = 'finishReason=' + (cand.finishReason || '?');
    throw err;
  }
  const parsed = JSON.parse(raw.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim());
  const lines = Array.isArray(parsed.lines) ? parsed.lines : [];
  if (!lines.length) throw new Error('no_lines');
  return lines;
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const key = env.GEMINI_API_KEY || env.GEMINI_KEY || env.GOOGLE_API_KEY || env.GOOGLE_GENAI_API_KEY;
  if (!key) {
    return json(
      {
        ok: false,
        code: 'no_server_key',
        message: '서버에 GEMINI_API_KEY 가 아직 등록되지 않았습니다. Cloudflare Pages → oneclick-4ex → Settings → Environment variables 에 GEMINI_API_KEY 를 넣고 다시 배포하면 바로 동작합니다.',
      },
      503
    );
  }

  let body;
  try {
    body = await request.json();
  } catch (_) {
    return json({ ok: false, code: 'bad_request', message: 'JSON 본문이 필요합니다.' }, 400);
  }

  const b64 = cleanBase64(body && body.image);
  if (!b64) return json({ ok: false, code: 'no_image', message: 'image(베이스64)가 비었습니다.' }, 400);
  if (b64.length > 12 * 1024 * 1024) {
    return json({ ok: false, code: 'too_large', message: '사진이 너무 큽니다(12MB 초과).' }, 413);
  }
  const mime = /^image\/(jpeg|png|webp)$/.test(body.mimeType || '') ? body.mimeType : 'image/jpeg';

  const wanted = (env.GEMINI_MODEL || '').trim();
  const models = wanted ? [wanted, ...MODELS.filter((m) => m !== wanted)] : MODELS;

  let lastErr = null;
  for (const model of models) {
    try {
      const lines = await askGemini(key, model, b64, mime);
      return json({ ok: true, model, count: lines.length, lines });
    } catch (e) {
      lastErr = e;
      // 열쇠 문제(400/401/403)면 다른 모델도 같으니 바로 멈춘다.
      if (e.status === 400 || e.status === 401 || e.status === 403) break;
    }
  }

  return json(
    {
      ok: false,
      code: 'upstream_error',
      message: 'AI가 글자를 읽지 못했습니다. 잠시 뒤 다시 시도해 주세요.',
      detail: lastErr ? String(lastErr.message) + ' ' + String(lastErr.detail || '') : '',
    },
    502
  );
}
