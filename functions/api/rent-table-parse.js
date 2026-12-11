/**
 * KTS 원클릭 — 임대 내역 표 사진 AI 인식 (012 · 2026-12-11)
 *
 * POST /api/rent-table-parse
 *   { image: "<base64 또는 dataURL>", mimeType?: "image/jpeg", hint?: "서울 동대문구 장안동 310-4" }
 *   → { ok:true, model, ms,
 *       table:{ title, rows:[{floor,room,use,pyeong,pyeongM2,deposit,rent,mgmt,from,to,vacant,note,unread}], printedTotals:{deposit,rent,mgmt}, unread:[…] },
 *       calc:{ rows, vacantRows, all:{deposit,rent,mgmt,rentPlusMgmt}, now:{deposit,rent,mgmt,rentPlusMgmt} },
 *       checks:[{k,printed,calc,diff,ok}], needs_check }
 *   → { ok:false, code: 'no_key'|'bad_request'|'no_image'|'too_large'|'no_rows'|'ai_fail'|'bad_ai_json'|'upstream_timeout', message, detail }
 *
 * GET /api/rent-table-parse → { ok:true, key:true|false, models:[…], freePerDay:2 }
 *
 * 열쇠는 Cloudflare Pages 환경변수 GEMINI_API_KEY 에만 둔다(클라이언트 노출 금지).
 * 사진은 저장하지 않는다 — 읽고 버린다. 표에 적힌 사람 이름·전화번호는 답에 담지 않는다.
 * 금액 단위는 만원, 면적은 평(㎡는 pyeongM2). 반올림은 0.1 단위.
 */

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
const out = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json;charset=UTF-8', 'Cache-Control': 'no-store' } });

/* 실제 쓸 수 있는 이름만 (2026-12-11 실측 51개 목록 기준 · gemini-3-flash 는 이 키에 없음) */
const MODELS = (env) => [env && env.GEMINI_MODEL,
  'gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-flash-latest', 'gemini-3-flash-preview', 'gemini-2.5-flash']
  .filter((v, i, a) => v && a.indexOf(v) === i);

const ROW = {
  type: 'object',
  properties: {
    floor: { type: 'string', nullable: true },
    room: { type: 'string' },
    use: { type: 'string', nullable: true },
    pyeong: { type: 'number', nullable: true },
    pyeongM2: { type: 'number', nullable: true },
    deposit: { type: 'number', nullable: true },
    rent: { type: 'number', nullable: true },
    mgmt: { type: 'number', nullable: true },
    from: { type: 'string', nullable: true },
    to: { type: 'string', nullable: true },
    vacant: { type: 'boolean' },
    note: { type: 'string', nullable: true },
    unread: { type: 'boolean' },
  },
  required: ['room', 'vacant'],
  propertyOrdering: ['floor', 'room', 'use', 'pyeong', 'pyeongM2', 'deposit', 'rent', 'mgmt', 'from', 'to', 'vacant', 'note', 'unread'],
};

const SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', nullable: true },
    rows: { type: 'array', items: ROW },
    printedTotals: {
      type: 'object',
      properties: { deposit: { type: 'number', nullable: true }, rent: { type: 'number', nullable: true }, mgmt: { type: 'number', nullable: true } },
      required: ['deposit', 'rent', 'mgmt'],
    },
    unread: { type: 'array', items: { type: 'string' } },
  },
  required: ['rows', 'printedTotals'],
  propertyOrdering: ['title', 'rows', 'printedTotals', 'unread'],
};

const PROMPT = `너는 한국 상가·빌딩의 '임대 현황표' 사진을 읽는 표 추출기다. 사진에 보이는 것만 읽고, 보이지 않는 값은 절대 지어내지 않는다.

[읽는 순서]
1) 표 제목이 있으면 title 에 그대로 적는다(예: "대흥개발 임대현황 (장한로 158)").
2) 머리글에서 열 이름을 확인한다: 호수·호실·층 / 상호·업종 / 평수·면적 / 보증금 / 월세 / 관리비 / 계약일자 / 만기일자 / 비고.
3) 행을 위에서 아래로 하나도 빠뜨리지 않고 읽는다. 마지막에 행 수를 다시 세어 맞춘다.
4) 표 아래 합계 줄이 있으면 printedTotals 에 따로 적는다(행 합계와 섞지 않는다).

[값 규칙]
- 금액 단위는 만원이다. "3,000" = 3000 · "3,000만원" = 3000 · "3억" = 30000 · "1억2,000" = 12000 · "300" = 300.
  사진에 원 단위(예: 30,000,000)로 적혀 있으면 만원으로 나눠 적는다.
- 평수는 숫자(소수 1자리). ㎡로만 적혀 있으면 pyeongM2 에 그 숫자를 적고 pyeong 은 비운다(환산하지 않는다).
- 계약일자·만기일자는 YYYY-MM-DD. "23.5.1" → 2023-05-01 · "2023.05" → 2023-05 · 못 읽으면 null.
- 호수는 보이는 그대로("201", "B01", "2층"). 층 칸이 따로 있으면 floor 에 적는다. 세로 병합 칸은 아래 행에도 같은 값을 적는다.
- 상호는 상호·업종만 적는다. 사람 이름·전화번호·주민번호·계좌번호는 적지 않는다(보이면 빈 문자열).
- "공실"·"비어있음"·"임대 안 됨"·"VACANT"·빈칸에 X 표시 → vacant: true. 그 행의 보증금·월세·관리비는 보이는 값 그대로(없으면 null).
- 한 행이 두 줄로 접혀 보이면 한 행으로 합친다.
- 흐리거나 잘려 읽을 수 없는 행은 값을 지어내지 말고 unread: true 로 두고, unread 배열에 그 위치("4번째 줄 호수")를 적는다.

[답]
아래 JSON 하나로만 답한다. 설명 문장·머리말·코드블록 표시 금지.`;

function numOf(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(String(v).replace(/[^\d.\-]/g, ''));
  return isFinite(n) ? n : null;
}
function sumOf(rows, k) {
  let s = 0, n = 0;
  rows.forEach((r) => { const v = numOf(r && r[k]); if (v != null) { s += v; n++; } });
  return n ? Math.round(s * 10) / 10 : null;
}
function plus(a, b) { return a == null && b == null ? null : Math.round(((a || 0) + (b || 0)) * 10) / 10; }
function totals(rows) {
  const rent = sumOf(rows, 'rent'), mgmt = sumOf(rows, 'mgmt');
  return { deposit: sumOf(rows, 'deposit'), rent, mgmt, rentPlusMgmt: plus(rent, mgmt) };
}

async function ask(key, model, b64, mime, hint) {
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(key);
  const body = {
    contents: [{ role: 'user', parts: [{ text: PROMPT + (hint ? '\n\n[참고 — 이 표가 붙은 매물 주소] ' + hint : '') }, { inlineData: { mimeType: mime, data: b64 } }] }],
    generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA, temperature: 0, maxOutputTokens: 8192 },
  };
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(60000) });
  const text = await r.text();
  if (!r.ok) { const e = new Error('upstream_' + r.status); e.detail = text.slice(0, 300); e.status = r.status; throw e; }
  const d = JSON.parse(text);
  const raw = (((d.candidates && d.candidates[0] && d.candidates[0].content) || {}).parts || []).map((p) => p.text || '').join('');
  const mm = /\{[\s\S]*\}/.exec(raw);
  if (!mm) throw new Error('bad_ai_json');
  return JSON.parse(mm[0]);
}

export async function onRequestOptions() { return new Response(null, { status: 204, headers: CORS }); }

export async function onRequestGet({ env }) {
  const key = env && (env.GEMINI_API_KEY || env.GEMINI_KEY || env.GOOGLE_API_KEY);
  return out({ ok: true, key: !!key, models: MODELS(env), freePerDay: 2 });
}

export async function onRequestPost({ request, env }) {
  const key = env && (env.GEMINI_API_KEY || env.GEMINI_KEY || env.GOOGLE_API_KEY);
  if (!key) return out({ ok: false, code: 'no_key', message: 'GEMINI_API_KEY 가 배포 환경에 없습니다. 표는 손으로 적어 주세요.' });

  let body;
  try { body = await request.json(); } catch (_) { return out({ ok: false, code: 'bad_request', message: 'JSON 본문이 필요합니다.' }, 400); }
  let b64 = String((body && body.image) || '');
  const comma = b64.indexOf(',');
  if (comma >= 0) b64 = b64.slice(comma + 1);
  b64 = b64.replace(/\s+/g, '');
  if (!b64) return out({ ok: false, code: 'no_image', message: '표 사진이 비었습니다.' }, 400);
  if (b64.length > 14 * 1024 * 1024) return out({ ok: false, code: 'too_large', message: '사진이 너무 큽니다(10MB 초과) — 다시 찍어 주세요.' }, 413);
  const mime = /^image\/(png|jpeg|webp)$/.test((body && body.mimeType) || '') ? body.mimeType : 'image/jpeg';
  const hint = String((body && body.hint) || '').slice(0, 120);

  const t0 = Date.now();
  let lastErr = '';
  for (const model of MODELS(env)) {
    try {
      const ai = await ask(key, model, b64, mime, hint);
      const rows = (Array.isArray(ai.rows) ? ai.rows : []).map((r) => ({
        floor: r && r.floor != null ? String(r.floor) : '',
        room: r && r.room != null ? String(r.room) : '',
        use: r && r.use ? String(r.use) : '',
        pyeong: numOf(r && r.pyeong), pyeongM2: numOf(r && r.pyeongM2),
        deposit: numOf(r && r.deposit), rent: numOf(r && r.rent), mgmt: numOf(r && r.mgmt),
        from: r && r.from ? String(r.from) : null, to: r && r.to ? String(r.to) : null,
        vacant: !!(r && r.vacant), note: r && r.note ? String(r.note) : '', unread: !!(r && r.unread),
      })).filter((r) => r.room || r.use);
      const readable = rows.filter((r) => !r.unread);
      if (!readable.length) { lastErr = 'no_rows'; continue; }

      const all = totals(readable), now = totals(readable.filter((r) => !r.vacant));
      const pt = (ai.printedTotals || {});
      const checks = ['deposit', 'rent', 'mgmt'].map((k) => {
        const printed = numOf(pt[k]), calc = all[k];
        const ok = printed == null || calc == null ? null : Math.abs(printed - calc) <= 0.5;
        return { k, printed, calc, diff: printed != null && calc != null ? Math.round((calc - printed) * 10) / 10 : null, ok };
      });
      const unread = (Array.isArray(ai.unread) ? ai.unread : []).map(String).slice(0, 10);

      return out({
        ok: true, model, ms: Date.now() - t0,
        table: { title: ai.title ? String(ai.title) : '', rows, printedTotals: { deposit: numOf(pt.deposit), rent: numOf(pt.rent), mgmt: numOf(pt.mgmt) }, unread },
        calc: { rows: readable.length, vacantRows: readable.filter((r) => r.vacant).length, all, now },
        checks, needs_check: checks.some((c) => c.ok === false) || unread.length > 0,
      });
    } catch (e) {
      lastErr = String((e && (e.detail || e.message)) || e).slice(0, 200);
      if (e && (e.status === 400 || e.status === 401 || e.status === 403)) break;
    }
  }
  const code = /timeout|aborted/i.test(lastErr) ? 'upstream_timeout' : /bad_ai_json/.test(lastErr) ? 'bad_ai_json' : lastErr === 'no_rows' ? 'no_rows' : 'ai_fail';
  return out({ ok: false, code, message: '표를 읽지 못했습니다 — 표를 다시 찍거나 손으로 적어 주세요.', detail: lastErr }, 502);
}
