/**
 * KTS 원클릭 — AI 펫 소통 · 멀티모달 상태 보기  · POST /api/petmind
 *   { species: "dog"|"cat", prev: "직전 라벨"|"", image: "<jpeg base64>", audio: { rms, peak, zcr, seconds } | null }
 * → { ok: true, model, label, confidence, advice, signal, reason }
 *   label 은 정해진 목록 안에서만. confidence 0~100. 화면은 40 미만이면 "판단 어려움"으로 보인다.
 *   실패도 200 + ok:false (콘솔에 빨간 에러를 남기지 않게). 열쇠 없음 → code: "no_key".
 *
 * 열쇠는 Cloudflare Pages 환경변수 GEMINI_API_KEY 에만 둔다(클라이언트 노출 금지).
 * 사진은 분석에만 쓰고 저장하지 않는다. 소리는 녹음이 아니라 숫자 3개(크기·최고·떨림)만 받는다.
 */
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};
const MODELS = ['gemini-3.5-flash', 'gemini-3-flash-preview', 'gemini-flash-latest', 'gemini-2.5-flash'];
const LABELS = ['편안', '놀이 요청', '경계', '불안', '배고픔', '졸림', '관심·호기심', '동물 안 보임'];
const SIGNALS = ['clicker', 'whistle', 'calm', 'come', 'none'];

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    label: { type: 'STRING', enum: LABELS },
    confidence: { type: 'INTEGER' },
    advice: { type: 'STRING' },
    signal: { type: 'STRING', enum: SIGNALS },
    reason: { type: 'STRING' },
  },
  required: ['label', 'confidence', 'advice', 'signal', 'reason'],
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CORS },
  });
}

function prompt(species, prev, audio) {
  const who = species === 'cat' ? '고양이' : '강아지';
  const a = audio && typeof audio === 'object'
    ? `최근 ${Number(audio.seconds) || 3}초 소리 숫자(녹음 아님): 평균 크기 ${Number(audio.rms) || 0}/100, 최고 ${Number(audio.peak) || 0}/100, 떨림(제로크로싱) ${Number(audio.zcr) || 0}/100.`
    : '소리 숫자 없음(마이크 꺼짐).';
  return `당신은 반려동물 행동을 조심스럽게 관찰하는 도우미입니다. 사진 1장과 소리 숫자로 ${who}의 지금 상태를 고릅니다.
${a}
직전 상황: ${prev ? prev : '없음'}.

규칙:
1. label 은 반드시 다음 중 하나: ${LABELS.join(', ')}. 사진에 ${who}가 안 보이거나 흐리면 '동물 안 보임'.
2. confidence 는 0~100 정수. 자세·귀·꼬리·눈이 분명히 보일 때만 70 이상. 애매하면 40 미만으로 솔직하게. 없는 확신을 만들지 마세요.
3. advice 는 보호자가 지금 할 행동 한 줄(40자 이내, 한국어, 존댓말). 의학적 진단·약 처방 금지.
4. signal 은 추천 신호: clicker(편안·잘한 행동 표시), whistle(부르기·주의 돌리기), calm(진정 소리), come(이리와), none(신호 없이 지켜보기).
5. reason 은 사진에서 본 근거 한 줄(자세·표정 등, 30자 이내). 사진에 없는 것을 지어내지 마세요.`;
}

async function ask(key, model, b64, species, prev, audio) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;
  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt(species, prev, audio) }, { inlineData: { mimeType: 'image/jpeg', data: b64 } }] }],
    generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA, temperature: 0, maxOutputTokens: 1024 },
  };
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const text = await r.text();
  if (!r.ok) { const e = new Error(`upstream_${r.status}`); e.status = r.status; throw e; }
  const d = JSON.parse(text);
  const cand = (d.candidates && d.candidates[0]) || {};
  const raw = ((cand.content && cand.content.parts) || []).map((p) => p.text || '').join('');
  if (!raw) throw new Error('empty_answer');
  return JSON.parse(raw.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim());
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function onRequestPost({ request, env }) {
  const key = env.GEMINI_API_KEY || env.GEMINI_KEY || env.GOOGLE_API_KEY || env.GOOGLE_GENAI_API_KEY;
  if (!key) return json({ ok: false, code: 'no_key', message: 'AI 열쇠가 없습니다' });
  let body;
  try { body = await request.json(); } catch (e) { return json({ ok: false, code: 'bad_request', message: 'JSON 본문이 필요합니다.' }, 400); }
  let b64 = String((body && body.image) || '');
  const comma = b64.indexOf(',');
  if (comma >= 0) b64 = b64.slice(comma + 1);
  b64 = b64.replace(/\s+/g, '');
  if (!b64) return json({ ok: false, code: 'no_image', message: '카메라 사진이 없습니다' });
  if (b64.length > 2 * 1024 * 1024) return json({ ok: false, code: 'too_large', message: '사진이 너무 큽니다' }, 413);
  const species = body.species === 'cat' ? 'cat' : 'dog';
  const prev = String(body.prev || '').slice(0, 40);
  const audio = body.audio && typeof body.audio === 'object' ? body.audio : null;

  let last = '';
  /* 제미나이가 잠깐 바쁠 때(503) 한 바퀴 더 — 모델 순서대로 최대 2바퀴 */
  const tries = MODELS.concat(MODELS.slice(0, 2));
  for (let i = 0; i < tries.length; i++) {
    const model = tries[i];
    if (i >= MODELS.length) await new Promise((r) => setTimeout(r, 800));
    try {
      const o = await ask(key, model, b64, species, prev, audio);
      const label = LABELS.indexOf(o.label) >= 0 ? o.label : '동물 안 보임';
      let conf = Math.round(Number(o.confidence));
      if (!isFinite(conf)) conf = 0;
      conf = Math.max(0, Math.min(100, conf));
      if (label === '동물 안 보임') conf = Math.min(conf, 39);
      return json({
        ok: true, model, label, confidence: conf,
        advice: String(o.advice || '').slice(0, 60),
        signal: SIGNALS.indexOf(o.signal) >= 0 ? o.signal : 'none',
        reason: String(o.reason || '').slice(0, 50),
      });
    } catch (e) {
      last = String(e.message || e);
      if (e.status === 400 || e.status === 401 || e.status === 403) break;
    }
  }
  return json({ ok: false, code: last.indexOf('429') >= 0 ? 'quota' : 'upstream_error', message: 'AI 분석을 하지 못했습니다', detail: last });
}
