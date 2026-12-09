/**
 * KTS 매물 수집 입구 (463 S2 · 2026-12-09)
 * POST /api/intake  (application/json)
 *   { src:"sms-in"|"sms-out"|"kakao"|"paste", at, from, text, attachments? }
 * → { ok, verdict:{kind,score,why}, item:{id,fp,title,region,kind,sale,loan,area,jn,terms,phone(가림),status,warn}, ai:false }
 * 무상태: 원문·번호를 저장하지 않고 돌려주기만 한다. 응답에 원문(text)·전체 번호가 없다.
 * 규칙은 functions/api/_realty-rules.js (tools/sync-rules.mjs 가 shared/realty-rules.js 에서 복사) 하나.
 */
import { KTS_REALTY as R } from './_realty-rules.js';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, x-kts-token',
  'Access-Control-Max-Age': '86400',
};
const out = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json;charset=UTF-8' } });
const SRC = new Set(['sms-in', 'sms-out', 'kakao', 'paste']);

/* IP당 분당 60회 — isolate 안 메모리(무상태 원칙: 번호·원문은 담지 않음) */
const HITS = new Map();
function limited(ip) {
  const now = Date.now(), w = Math.floor(now / 60000), k = ip + ':' + w;
  const n = (HITS.get(k) || 0) + 1; HITS.set(k, n);
  if (HITS.size > 5000) for (const key of HITS.keys()) if (!key.endsWith(':' + w)) HITS.delete(key);
  return n > 60;
}

async function sha1(s) {
  const b = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
/* 지문 = sha1(지번정규화 + 종류 + 매매가 + 총면적) — 광고·수수료 말만 바뀐 재전송도 같은 지문 */
export async function fingerprint(x) {
  const jn = String(x.jibun || x.addr || x.region || '').replace(/\s+/g, '');
  const area = (String(x.area || '').match(/[\d.]+/) || [''])[0];
  return (await sha1([jn, x.kind || '', x.sale || x.price || '', area].join('|'))).slice(0, 16);
}

export async function onRequestOptions() { return new Response(null, { status: 204, headers: CORS }); }

export async function onRequestPost({ request }) {
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  if (limited(ip)) return out({ ok: false, code: 'rate', message: '1분에 60건까지입니다. 잠시 뒤 다시 보내 주세요.' }, 429);
  let b;
  try { b = await request.json(); } catch { return out({ ok: false, code: 'bad_request', message: 'JSON 으로 보내 주세요.' }, 400); }
  const text = String(b && b.text || '').slice(0, 8000);
  const src = SRC.has(b && b.src) ? b.src : 'paste';
  if (!text.trim()) return out({ ok: false, code: 'empty', message: '글이 비어 있습니다.' }, 400);

  const v = R.verdict(text);
  const verdict = { kind: v.kind, score: v.score, why: v.why || [] };
  if (v.kind === 'noise') return out({ ok: true, verdict, item: null, ai: false });

  const x = R.parseOne(text, { from: '', time: String(b.at || '') });
  const warn = [];
  if (x.price) warn.push("원문 '" + x.price + "' 그대로 — 계산값과 다르면 경고만");
  (x.warn || []).forEach((w) => warn.push(w));
  const fp = await fingerprint(x);
  const day = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const areaNums = (x.parts && x.parts.length ? x.parts : [x.area]).map((s) => parseFloat(String(s || '').replace(/[^\d.]/g, ''))).filter((n) => n > 0);
  const item = {
    id: 'r-' + day + '-' + fp.slice(0, 6), fp, src,
    title: x.title || x.summary || '', region: x.region || '', kind: x.kind || '', type: x.type || '',
    sale: x.sale || null, loan: x.loan || null, deposit: x.deposit || null, monthly: x.monthly || null,
    area: areaNums, jn: x.parcels || (x.jibun ? [x.jibun.replace(/^[^\d산]+/, '')] : []), addr: x.addr || '',
    terms: x.terms || '', phone: x.phone ? R.maskPhone(x.phone) : '',
    status: v.kind === 'hold' ? 'hold' : (x.status || 'ok'), warn,
  };
  return out({ ok: true, verdict, item, ai: false });
}
