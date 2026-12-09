/**
 * KTS 답장·공유·안부 초안 (463 S3·S4 · 2026-12-09)
 * POST /api/draft  (application/json)
 *   { purpose:"reply"|"share"|"hello", ch:"sms"|"kakao", person:{name,role,pattern}, history:[{dir,at,text}], listing:{…}|null, engine:"auto"|"gemini"|"claude" }
 * → { ok, draft, why:[…], engine:"gemini"|"claude"|"rules", warn:[…], ad:boolean }
 * 엔진: Gemini(GEMINI_API_KEY · 모델 폴백) → (선택) Claude 다듬기(ANTHROPIC_API_KEY) → 키 없음·429·오류면 규칙 초안. 초안이 안 나오는 경우는 없다.
 * 무상태: 대화·번호를 저장하지 않는다. 이 함수는 아무에게도 보내지 않는다(발송은 /api/send 하나, 카톡 발송 없음).
 */
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};
const out = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json;charset=UTF-8' } });
const MODELS = ['gemini-3.5-flash', 'gemini-3-flash-preview', 'gemini-flash-latest'];
const CLAUDE_MODEL = 'claude-sonnet-5-5';

const maskTel = (s) => String(s || '').replace(/(01[016789])[-\s.]?(\d{3,4})[-\s.]?(\d{4})/g, '$1-****-$3');
const won = (n) => { n = Number(n) || 0; if (!n) return ''; const e = Math.floor(n / 1e8), m = Math.round((n % 1e8) / 1e4); return (e ? e + '억' : '') + (m ? (e ? ' ' : '') + m.toLocaleString('ko-KR') + '만' : '') || ''; };

/* 호칭 — 지난 대화(보낸 글)에서 쓴 호칭을 그대로 */
function honorific(person, history) {
  const p = (person && person.pattern && person.pattern['호칭']) || '';
  if (p) return p;
  const outs = (history || []).filter((h) => h.dir === 'out').map((h) => h.text).join(' ');
  const m = outs.match(/(사장님|대표님|소장님|실장님|선생님|회장님|이사님|부장님)/);
  return m ? m[1] : '사장님';
}
function lastIn(history) { const h = (history || []).filter((x) => x.dir === 'in'); return h.length ? String(h[h.length - 1].text || '') : ''; }
function daysSince(history) {
  const t = (history || []).map((h) => Date.parse(h.at)).filter((x) => x > 0).sort((a, b) => b - a)[0];
  return t ? Math.floor((Date.now() - t) / 864e5) : null;
}
function listingLine(l) {
  if (!l) return '';
  const price = l.priceText || (l.price && l.price.sale ? won(l.price.sale * 1e4) : '') || '';
  return [l.region || l.address || '', l.kind || l.type || '', price].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
}
function listingLink(l) {
  if (!l || !l.id) return '';
  return l.tour ? 'https://autooneclick.com/tour/view.html?id=' + encodeURIComponent(l.id) : 'https://autooneclick.com/listing/?m=' + encodeURIComponent(l.id);
}

/* 규칙 초안(폴백) — 지시서 3-2 그대로 + 안부는 매번 다르게 고를 수 있게 후보 여럿 */
const HELLO = [
  (h, me, d) => `${h}, ${me}입니다. 요즘 어떻게 지내십니까.`,
  (h, me, d) => `${h} 오랜만입니다. ${me}입니다. 잘 지내시지요?`,
  (h, me, d) => `${h}, ${me}입니다. 날이 많이 추워졌습니다. 건강 잘 챙기십시오.`,
  (h, me, d) => `${h} 안녕하십니까. ${me}입니다. 하시는 일은 잘 되시지요?`,
  (h, me, d) => `${h}, 그동안 잘 지내셨습니까. ${me}입니다. 시간 되실 때 차 한잔 하시지요.`,
  (h, me, d) => `${h} ${me}입니다. 지난번엔 감사했습니다. 요즘 현장은 어떠십니까.`,
];
function rules(b, variant) {
  const h = honorific(b.person, b.history), me = (b.me || 'KTS 김대표').slice(0, 12), why = [];
  why.push(`호칭 '${h}' — ${b.person && b.person.pattern && b.person.pattern['호칭'] ? '저장된 패턴' : '지난 대화 기준'}`);
  let t;
  if (b.purpose === 'hello') {
    const d = daysSince(b.history), i = Math.abs(Number(variant) || 0) % HELLO.length;
    t = HELLO[i](h, me, d);
    why.push(d != null ? `마지막 연락 ${d}일 전 — 안부만(물건 없음)` : '연락 기록 없음 — 안부만');
  } else if (b.purpose === 'share') {
    const ln = listingLine(b.listing), link = listingLink(b.listing);
    t = `${h}, ${me}입니다. 이 물건 한번 봐 주세요.\n${ln}${link ? ' ' + link : ''}`;
    why.push('물건 정보는 넘겨받은 값만(지어낸 숫자 없음)');
  } else {
    const q = lastIn(b.history);
    if (/(얼마|가격|금액|평|조건|융자|대출|보증금|월세|매매가|\d억)/.test(q)) t = '확인해서 다시 연락드리겠습니다.';
    else if (/[?？]|까요|나요|습니까|세요\s*$/.test(q)) t = '네, 확인했습니다.';
    else t = `네 ${h}, 감사합니다.`;
    if (q) why.push('받은 글: "' + maskTel(q).slice(0, 40) + (q.length > 40 ? '…' : '') + '"');
  }
  if (b.ch === 'kakao') t = t.replace(/입니다\./g, '입니다').replace(/십시오\./g, '세요');
  return { draft: t, why };
}

/* 광고 판정 — 문자로 물건을 보내면 광고(4-5) */
function adWrap(b, text, env, warn) {
  if (!(b.ch === 'sms' && b.purpose === 'share')) return { text, ad: false, locked: false };
  const opt = String(env.AD_OPT_OUT || b.optOut || '').trim();
  let t = text.replace(/^\(광고\)\s*/, '');
  t = '(광고) ' + t + '\n무료수신거부 ' + (opt || '080 번호 미등록');
  warn.push('(광고) 표기·수신거부 문구를 붙였습니다');
  if (!opt) warn.push('080 번호 미등록 — 발송 잠금');
  return { text: t, ad: true, locked: !opt };
}

async function gemini(key, b) {
  const sys = [
    '너는 부동산 중개사(대표님)의 답장 초안을 쓰는 비서다. 초안만 쓴다. 보내지 않는다.',
    '지난 대화의 호칭·말투·말끝을 그대로 따라간다. 새 말투를 만들지 않는다.',
    b.ch === 'sms' ? '문자: 한두 문장, 인사·용건·맺음. 이모지 금지. 90자 안쪽.' : '카톡: 더 짧고 구어. 지난 대화에서 그 사람과 실제로 쓴 표현만 쓴다.',
    '없는 숫자·날짜·주소·조건을 지어내지 않는다. 물건 정보는 listing 값만 쓴다.',
    '상대가 묻지 않은 것을 먼저 팔지 않는다(안부면 안부만).',
    '(광고) 표기·수신거부 문구는 쓰지 않는다(서버가 붙인다).',
    '출력: JSON {"draft":"…","why":["근거 1","근거 2"]} — why 에 지난 대화 인용 1줄 포함.',
  ].join('\n');
  const user = JSON.stringify({ purpose: b.purpose, ch: b.ch, person: { name: b.person && b.person.name, role: b.person && b.person.role, pattern: b.person && b.person.pattern }, history: (b.history || []).slice(-10).map((h) => ({ dir: h.dir, at: h.at, text: maskTel(h.text).slice(0, 300) })), listing: b.listing ? { region: b.listing.region, kind: b.listing.kind, priceText: listingLine(b.listing), link: listingLink(b.listing) } : null });
  let lastErr;
  for (const model of MODELS) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: { responseMimeType: 'application/json', temperature: b.purpose === 'hello' ? 0.9 : 0.3, maxOutputTokens: 4096 } }),
      });
      if (!r.ok) { lastErr = new Error('upstream_' + r.status); if (r.status === 429) break; continue; }
      const d = await r.json();
      const raw = (((d.candidates || [])[0] || {}).content || {}).parts || [];
      const j = JSON.parse(raw.map((p) => p.text || '').join('').replace(/^```json\s*/i, '').replace(/```\s*$/, ''));
      if (j && j.draft) return { draft: String(j.draft).trim(), why: (j.why || []).slice(0, 3).map(String), engine: 'gemini' };
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('gemini_fail');
}
async function claudePolish(key, b, draft) {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: CLAUDE_MODEL, max_tokens: 400, system: '부동산 중개사의 문자/카톡 초안을 다듬는다. 뜻·숫자·호칭은 바꾸지 않고, 더 자연스럽게만. 없는 사실을 더하지 않는다. 다듬은 초안 글만 출력.', messages: [{ role: 'user', content: `채널: ${b.ch}\n초안: ${draft}` }] }),
  });
  if (!r.ok) throw new Error('claude_' + r.status);
  const d = await r.json();
  const t = ((d.content || [])[0] || {}).text || '';
  return t.trim() || draft;
}

/* 숫자 창작 막기 — 초안에 원문·물건에 없던 숫자가 생기면 규칙 초안으로 되돌린다 */
function inventedNumbers(draft, b) {
  const src = JSON.stringify(b.history || []) + JSON.stringify(b.listing || {}) + listingLine(b.listing);
  const nums = (String(draft).match(/\d[\d,.]*/g) || []).filter((n) => n.replace(/\D/g, '').length >= 2);
  return nums.filter((n) => src.indexOf(n) < 0 && src.indexOf(n.replace(/,/g, '')) < 0);
}

export async function onRequestOptions() { return new Response(null, { status: 204, headers: CORS }); }

export async function onRequestPost({ request, env }) {
  let b;
  try { b = await request.json(); } catch { return out({ ok: false, code: 'bad_request', message: 'JSON 으로 보내 주세요.' }, 400); }
  b = b || {};
  b.purpose = ['reply', 'share', 'hello'].includes(b.purpose) ? b.purpose : 'reply';
  b.ch = b.ch === 'kakao' ? 'kakao' : 'sms';
  b.history = Array.isArray(b.history) ? b.history.slice(-10) : [];
  if (b.purpose === 'share' && !b.listing) return out({ ok: false, code: 'no_listing', message: '공유할 물건이 없습니다.' }, 400);
  const warn = [];
  let res = null;
  const gkey = env.GEMINI_API_KEY || env.GEMINI_KEY || env.GOOGLE_API_KEY || env.GOOGLE_GENAI_API_KEY;
  if (gkey && b.engine !== 'rules') {
    try {
      res = await gemini(gkey, b);
      const bad = inventedNumbers(res.draft, b);
      if (bad.length) { warn.push('AI 초안에 원문에 없는 숫자(' + bad.join(', ') + ') — 규칙 초안으로 바꿈'); res = null; }
    } catch (e) { warn.push('AI 초안 실패(' + String(e.message || e).slice(0, 30) + ') — 규칙 초안'); res = null; }
    if (res && b.engine === 'claude' && env.ANTHROPIC_API_KEY) {
      try { res.draft = await claudePolish(env.ANTHROPIC_API_KEY, b, res.draft); res.engine = 'claude'; }
      catch (e) { warn.push('Claude 다듬기 실패 — Gemini 초안 그대로'); }
    }
  }
  if (!res) { const r = rules(b, b.variant); res = { draft: r.draft, why: r.why, engine: 'rules' }; }
  if (b.ch === 'sms') res.draft = res.draft.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').trim();   /* 문자 이모지 금지 */
  const ad = adWrap(b, res.draft, env, warn);
  return out({ ok: true, draft: ad.text, why: res.why, engine: res.engine, warn, ad: ad.ad, sendLocked: ad.locked });
}
