/**
 * KTS 원클릭 — 서류 발급 주문: 차감 → 발급 → 실패하면 복원 (731 · 2027-01-01 시야)
 *   GET  ?action=config             살 수 있는 서류·값
 *   GET  ?action=orders             내 발급 주문(최근 50)
 *   GET  ?action=order&id=          주문 하나의 진행
 *   GET  ?action=pdf&id=<서류번호>  받은 PDF (본인 것만 · 7일 보관)
 *   POST {action:'create', key, total, items:[{pnu, addr, docs:[…]}]}   충전금에서 한 번에 차감
 *   POST {action:'run', id}         서류 한 통 떼기(등기부는 끝날 때까지 다시 부른다)
 *
 * · 시험(test) 지갑이면 바깥 업체를 절대 부르지 않고 '시험용' PDF 를 준다
 * · 실제 발급은 ISSUE_LIVE_ON='1' 이고 업체 열쇠가 있을 때만. 열 서류는 ISSUE_DOCS(기본 'land,map')로 정한다
 *     land·map·bldg → 에이픽 APICK_API_KEY · deed_land·deed_bldg → 등기고 DEUNGGIGO_API_KEY
 * · 받은 PDF 에는 소유자 이름이 있다 → DOC_KV(없으면 QUOTA)에 7일만 두고 저절로 지워진다. 기록(log)에는 남기지 않는다
 */
import { db, reply, no, sameSite, body, rand, payMode, whoami, balance, entry, isDup, isShort } from './_ledger.js';
export const DOCS = {
  land: { name: '토지·임야대장', price: 500 }, map: { name: '지적도·임야도', price: 500 }, bldg: { name: '건축물대장', price: 500 },
  deed_land: { name: '토지 등기부', price: 2300 }, deed_bldg: { name: '건물 등기부', price: 2300 },
};
const MAXN = 200, KEEP = 7 * 86400, STALE = 10 * 60e3, ID = /^[a-z]\w{8,60}$/;
const kv = (env) => env.DOC_KV || env.QUOTA || null;
const isDeed = (d) => d.indexOf('deed_') === 0;
export function openDocs(env, mode) {
  if (mode === 'test') return Object.keys(DOCS);
  if (mode !== 'live' || env.ISSUE_LIVE_ON !== '1' || !kv(env)) return [];
  const want = String(env.ISSUE_DOCS || 'land,map').split(',').map((s) => s.trim());
  return Object.keys(DOCS).filter((d) => want.includes(d) && (isDeed(d) ? env.DEUNGGIGO_API_KEY : env.APICK_API_KEY));
}
const view = (i) => ({ id: i.id, addr: i.addr, doc: i.doc, name: (DOCS[i.doc] || {}).name || i.doc, price: i.price, status: i.status === 'failing' ? 'failed' : i.status, reason: i.reason || '', doneAt: i.done_at, pdf: i.status === 'done' && Date.now() - i.done_at < KEEP * 1000 });

export async function onRequestGet({ request, env }) {
  const q = new URL(request.url).searchParams, a = q.get('action'), mode = payMode(env);
  try {
    const D = mode === 'off' ? null : await db(env);
    if (a === 'config') { const o = D ? openDocs(env, mode) : []; return reply({ ok: true, mode: D ? mode : 'off', docs: Object.fromEntries(Object.entries(DOCS).map(([k, v]) => [k, { ...v, open: o.includes(k) }])) }); }
    if (!D) return no(503, 'not_live', '발급을 준비하고 있어요.');
    const me = await whoami(env, D, request); if (!me) return no(401, 'login', '로그인해 주세요.');
    const id = q.get('id') || '';
    if (a === 'orders') {
      await sweep(D, me.id);
      const L = (await D.prepare("SELECT o.id, o.total, o.created_at, COUNT(i.id) AS n, SUM(i.status='done') AS done, SUM(i.status='failed') AS failed, MIN(i.addr) AS addr, COUNT(DISTINCT i.pnu) AS lots FROM issue_orders o JOIN issue_items i ON i.order_id=o.id WHERE o.member_id=? AND o.mode=? GROUP BY o.id ORDER BY o.created_at DESC LIMIT 50").bind(me.id, mode).all()).results;
      return reply({ ok: true, orders: L });
    }
    if (!ID.test(id)) return no(400, 'bad_id', '번호가 올바르지 않아요.');
    if (a === 'order') { await sweep(D, me.id); return one(D, me, mode, id); }
    if (a === 'pdf') {
      const i = await D.prepare("SELECT id, doc, addr FROM issue_items WHERE id=? AND member_id=? AND status='done'").bind(id, me.id).first();
      if (!i) return no(404, 'not_found', '서류를 찾지 못했어요.');
      const buf = kv(env) ? await kv(env).get('doc:' + i.id, 'arrayBuffer') : null;
      if (!buf) return no(410, 'gone', '보관 기간(7일)이 지났거나 아직 저장 중이에요. 잠시 뒤 다시 눌러 주세요.');
      const nm = encodeURIComponent((i.addr + '_' + DOCS[i.doc].name).replace(/[\s·]+/g, '_') + '.pdf');
      return new Response(buf, { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `${q.get('dl') ? 'attachment' : 'inline'}; filename="document.pdf"; filename*=UTF-8''${nm}`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
    }
    return no(400, 'bad_action', '알 수 없는 요청이에요.');
  } catch (_) { return no(503, 'no_store', '저장 칸이 응답하지 않아요. 잠시 뒤 다시 해 주세요.'); }
}
async function one(D, me, mode, id) {
  const o = await D.prepare('SELECT id, total, created_at FROM issue_orders WHERE id=? AND member_id=? AND mode=?').bind(id, me.id, mode).first();
  if (!o) return no(404, 'not_found', '주문을 찾지 못했어요.');
  const L = (await D.prepare('SELECT * FROM issue_items WHERE order_id=? ORDER BY rowid').bind(id).all()).results;
  return reply({ ok: true, mode, order: { id: o.id, total: o.total, at: o.created_at, items: L.map(view) }, balance: await balance(D, me.id, mode) });
}

export async function onRequestPost({ request, env }) {
  if (!sameSite(request)) return no(403, 'bad_origin', '우리 화면에서만 쓸 수 있어요.');
  const mode = payMode(env); if (mode === 'off') return no(503, 'not_live', '발급을 준비하고 있어요.');
  const b = await body(request); if (!b) return no(400, 'bad_request', '보낸 내용을 읽지 못했어요.');
  try {
    const D = await db(env); if (!D) return no(503, 'not_live', '발급을 준비하고 있어요.');
    const me = await whoami(env, D, request); if (!me) return no(401, 'login', '로그인해 주세요.');
    if (b.action === 'create') return create(env, D, me, mode, b);
    if (b.action === 'run') return run(env, D, me, mode, String(b.id || ''));
    return no(400, 'bad_action', '알 수 없는 요청이에요.');
  } catch (_) { return no(503, 'no_store', '저장 칸이 응답하지 않아요. 잠시 뒤 다시 해 주세요.'); }
}

async function create(env, D, me, mode, b) {
  const open = openDocs(env, mode), key = String(b.key || ''), items = [], seen = {};
  if (!/^[A-Za-z0-9-]{16,64}$/.test(key) || !Array.isArray(b.items)) return no(400, 'bad_request', '담은 서류를 확인해 주세요.');
  for (const x of b.items) {
    const pnu = String((x || {}).pnu || ''), addr = String((x || {}).addr || '').replace(/[\u0000-\u001f<>]/g, ' ').trim();
    if (!/^\d{10}[12]\d{8}$/.test(pnu) || addr.length < 4 || addr.length > 100 || !Array.isArray(x.docs)) return no(400, 'bad_request', '지번을 확인해 주세요.');
    for (const d of x.docs) {
      if (!Object.hasOwn(DOCS, d)) return no(400, 'bad_request', '서류 종류를 확인해 주세요.');
      if (!open.includes(d)) return no(400, 'doc_closed', DOCS[d].name + '은(는) 아직 준비 중이에요.');
      if (seen[pnu + d]) continue; seen[pnu + d] = 1;
      items.push({ id: 'i' + rand(12), pnu, addr, doc: d, price: DOCS[d].price });
    }
  }
  if (!items.length || items.length > MAXN) return no(400, 'bad_request', items.length ? `한 번에 ${MAXN}통까지예요. 나눠서 신청해 주세요.` : '서류를 골라 주세요.');
  const total = items.reduce((t, i) => t + i.price, 0);
  if (b.total !== total) return no(409, 'price_changed', '금액이 바뀌었어요. 다시 확인해 주세요.', { total });
  const id = 'o' + rand(12), now = Date.now(), lots = new Set(items.map((i) => i.pnu)).size, cnt = {};
  items.forEach((i) => { cnt[i.doc] = (cnt[i.doc] || 0) + 1; });
  const memo = { title: '서류 발급', orderId: id, addr: items[0].addr + (lots > 1 ? ` 외 ${lots - 1}필지` : ''), lines: Object.keys(cnt).map((d) => ({ name: DOCS[d].name, n: cnt[d], price: DOCS[d].price })) };
  const put = D.prepare('INSERT INTO issue_items (id, order_id, member_id, pnu, addr, doc, price, created_at) VALUES (?,?,?,?,?,?,?,?)');
  try {
    await D.batch([D.prepare('INSERT INTO issue_orders (id, member_id, mode, client_key, total, created_at) VALUES (?,?,?,?,?,?)').bind(id, me.id, mode, key, total, now),
      ...entry(D, { id: me.id, mode, delta: -total, kind: 'use', ref: id, memo }), ...items.map((i) => put.bind(i.id, id, me.id, i.pnu, i.addr, i.doc, i.price, now))]);
  } catch (e) {
    if (isShort(e)) return no(402, 'credit_short', '충전금이 모자라요.', { need: total, balance: await balance(D, me.id, mode) });
    if (!isDup(e)) throw e;   /* 같은 단추를 두 번 누름 — 먼저 만든 주문을 보여 주고 다시 빼지 않는다 */
    const o = await D.prepare('SELECT id FROM issue_orders WHERE member_id=? AND client_key=?').bind(me.id, key).first();
    return one(D, me, mode, o.id);
  }
  return one(D, me, mode, id);
}

/** 못 뗀 서류 값을 돌려준다. '되돌리는 중' 표시를 먼저 남겨, 도중에 끊겨도 sweep 이 이어서 끝낸다 */
async function giveBack(D, i, reason) {
  if (i.status !== 'failing') { const u = await D.prepare("UPDATE issue_items SET status='failing', reason=? WHERE id=? AND status IN ('queued','working')").bind(reason, i.id).run(); if (!u.meta.changes) return; }
  const o = await D.prepare('SELECT mode FROM issue_orders WHERE id=?').bind(i.order_id).first();
  try {
    await D.batch([...entry(D, { id: i.member_id, mode: o.mode, delta: i.price, kind: 'restore', ref: i.id, memo: { title: '발급 실패 · 되돌림', orderId: i.order_id, addr: i.addr, lines: [{ name: DOCS[i.doc].name, n: 1, price: i.price }], reason } }),
      D.prepare("UPDATE issue_items SET status='failed', done_at=? WHERE id=?").bind(Date.now(), i.id)]);
  } catch (e) { if (!isDup(e)) throw e; await D.prepare("UPDATE issue_items SET status='failed' WHERE id=? AND status='failing'").bind(i.id).run(); }
}
/** 창을 닫아 멈춘 것 정리: 답이 없는 발급 10분 · 접수된 등기부 60분 · 시작 안 한 것 24시간 */
async function sweep(D, member) {
  const t = Date.now();
  const L = (await D.prepare("SELECT * FROM issue_items WHERE member_id=? AND (status='failing' OR (status='working' AND upstream_id IS NULL AND started_at<?) OR (status='working' AND started_at<?) OR (status='queued' AND created_at<?)) LIMIT 50").bind(member, t - STALE, t - 6 * STALE, t - 864e5).all()).results;
  for (const i of L) await giveBack(D, i, i.status === 'queued' ? '하루 안에 시작하지 않음' : '발급처 응답 없음');
}

async function run(env, D, me, mode, id) {
  if (!ID.test(id)) return no(400, 'bad_id', '번호가 올바르지 않아요.');
  const get = () => D.prepare('SELECT i.*, o.mode FROM issue_items i JOIN issue_orders o ON o.id=i.order_id WHERE i.id=? AND i.member_id=? AND o.mode=?').bind(id, me.id, mode).first();
  const out = async () => reply({ ok: true, item: view(await get()), balance: await balance(D, me.id, mode) });
  let i = await get(); if (!i) return no(404, 'not_found', '서류를 찾지 못했어요.');
  if (i.status === 'done' || i.status === 'failed') return out();
  if (i.status === 'failing') { await giveBack(D, i, i.reason); return out(); }
  if (i.status === 'queued') {
    if (!openDocs(env, mode).includes(i.doc)) { await giveBack(D, i, '지금은 발급할 수 없는 서류'); return out(); }
    if (mode === 'live') {
      const n = (await D.prepare("SELECT COUNT(*) AS n FROM issue_items i JOIN issue_orders o ON o.id=i.order_id WHERE o.mode='live' AND i.started_at>?").bind(Date.now() - 864e5).first()).n;
      if (n >= (+env.ISSUE_DAILY_MAX || 300)) { await giveBack(D, i, '오늘 발급 한도를 넘음'); return out(); }
    }
    const u = await D.prepare("UPDATE issue_items SET status='working', started_at=? WHERE id=? AND status='queued'").bind(Date.now(), id).run();
    if (!u.meta.changes) return out();   /* 두 창에서 동시에 — 한 번만 뗀다 */
    i = await get();
  } else if (!i.upstream_id) return out();   /* 다른 요청이 떼는 중 */
  let r;
  try { r = mode === 'test' ? { pdf: sample(i) } : isDeed(i.doc) ? await deed(env, D, i) : await apick(env, i); } catch (_) { r = { bad: '발급처 연결이 끊김' }; }
  if (r.wait) return out();
  if (r.pdf) {
    try { if (kv(env)) await kv(env).put('doc:' + i.id, r.pdf, { expirationTtl: KEEP }); else if (mode === 'live') r.pdf = null; } catch (_) { r = { bad: '받은 서류를 저장하지 못함' }; }
    if (r.pdf) { await D.prepare("UPDATE issue_items SET status='done', done_at=? WHERE id=? AND status='working'").bind(Date.now(), i.id).run(); return out(); }
  }
  await giveBack(D, i, r.bad || '발급처에서 서류를 주지 않음');
  return out();
}

/* ── 발급처 ── */
const lotOf = (pnu) => ({ san: pnu[10] === '2', bungi: +pnu.slice(11, 15) + (+pnu.slice(15) ? '-' + +pnu.slice(15) : '') });
const PDF64 = /^JVBERi[A-Za-z0-9+/=\s]+$/;
export function pdfIn(o, deep = 0) {   /* 업체마다 칸 이름이 달라 PDF 로 시작하는 글자를 찾아낸다 */
  if (typeof o === 'string') { const s = o.replace(/^data:application\/pdf;base64,/, ''); return s.length > 200 && PDF64.test(s) ? s : ''; }
  if (!o || typeof o !== 'object' || deep > 8) return '';
  for (const v of Object.values(o)) { const s = pdfIn(v, deep + 1); if (s) return s; }
  return '';
}
const bytes = (b64) => Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0));
const isPdf = (u) => u.length > 100 && u[0] === 0x25 && u[1] === 0x50 && u[2] === 0x44 && u[3] === 0x46;
export async function apick(env, i) {
  const { san, bungi } = lotOf(i.pnu), f = new FormData();
  Object.entries({ address: i.addr, bungi, ledger: san ? '임야' : '토지', ...(san ? { san: '1' } : {}), ...(i.doc === 'map' ? { pnu: i.pnu } : {}) }).forEach(([k, v]) => f.set(k, v));
  const r = await fetch('https://apick.app/rest/' + { land: 'land_register', map: 'cadastral_map', bldg: 'building_register' }[i.doc], { method: 'POST', redirect: 'manual', headers: { Authorization: 'Bearer ' + env.APICK_API_KEY }, body: f, signal: AbortSignal.timeout(150000) });
  if (!r.ok) return { bad: '발급처가 거절함' };
  if (/json/i.test(r.headers.get('content-type') || '')) { const s = pdfIn(await r.json()); if (!s) return { bad: '발급처에 해당 서류가 없음' }; const u = bytes(s); return isPdf(u) ? { pdf: u } : { bad: '받은 서류가 깨짐' }; }
  const u = new Uint8Array(await r.arrayBuffer()); return isPdf(u) ? { pdf: u } : { bad: '받은 서류가 깨짐' };
}
async function dgg(env, method, path, b) { return fetch('https://deunggigo.kr/api/v1' + path, { method, redirect: 'manual', signal: AbortSignal.timeout(20000), headers: { Authorization: 'Bearer ' + env.DEUNGGIGO_API_KEY, 'Content-Type': 'application/json' }, ...(b ? { body: JSON.stringify(b) } : {}) }); }
async function deed(env, D, i) {
  const kind = i.doc === 'deed_land' ? '1' : '2', { san, bungi } = lotOf(i.pnu);
  if (!i.upstream_id) {
    /* 먼저 0원 검색 — 지번이 정확히 맞는 등기부가 하나일 때만 신청한다. 엉뚱한 등기부에 돈을 쓰지 않게 */
    const s = await dgg(env, 'POST', '/property-search', { address: i.addr, kindCls: kind }); if (!s.ok) return { bad: '등기부를 찾지 못함' };
    const j = await s.json(), want = new RegExp('(^|[^\\d-])' + (san ? '산\\s*' : '') + bungi + '(?![\\d-])');
    const L = [...new Set((Array.isArray(j.results) ? j.results : []).filter((v) => v && v.uniqueNo && want.test(String(v.address || '')) && (san || !new RegExp('산\\s*' + bungi + '(?![\\d-])').test(String(v.address)))).map((v) => v.uniqueNo))];
    if (L.length !== 1) return { bad: L.length ? '등기부가 여러 개라 하나로 정하지 못함' : '해당 등기부가 없음' };
    const r = await dgg(env, 'POST', '/inquiries', { issueType: '0', searchDiv: '1', uniqueNo: L[0], display: '1', cmortCheck: 'N', tradeCheck: 'N', smryYn: 'Y', cache: false });
    if (!r.ok) return { bad: '등기소 신청이 거절됨' };
    const q = await r.json(), up = String((q.inquiry || {}).id || q.inquiryId || ''); if (!/^[\w-]{4,80}$/.test(up)) return { bad: '접수 번호를 받지 못함' };
    await D.prepare('UPDATE issue_items SET upstream_id=? WHERE id=?').bind(up, i.id).run(); return { wait: 1 };
  }
  const r = await dgg(env, 'GET', '/inquiries/' + i.upstream_id).catch(() => null); if (!r || !r.ok) return { wait: 1 };
  const st = ((await r.json()).inquiry || {}).status;
  if (st === 'failed' || st === 'cancelled') return { bad: '등기소 발급 실패' };
  if (st !== 'completed') return { wait: 1 };
  const p = await dgg(env, 'GET', '/inquiries/' + i.upstream_id + '/pdf').catch(() => null); if (!p || !p.ok) return { wait: 1 };
  const u = new Uint8Array(await p.arrayBuffer()); return isPdf(u) ? { pdf: u } : { wait: 1 };
}
/** 시험용 PDF — 실제 서류로 보이지 않게 크게 적는다 */
function sample(i) {
  const t = `BT /F1 40 Tf 60 520 Td (TEST - NOT A REAL DOCUMENT) Tj ET BT /F1 18 Tf 60 470 Td (KTS OneClick test order  ${i.doc}  PNU ${i.pnu}) Tj ET`;
  const o = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 842 595]/Resources<</Font<</F1 5 0 R>>>>/Contents 4 0 R>>', `<</Length ${t.length}>>stream\n${t}\nendstream`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold>>'];
  let s = '%PDF-1.4\n'; const at = o.map((x, k) => { const p = s.length; s += `${k + 1} 0 obj${x}endobj\n`; return p; }), x = s.length;
  s += `xref\n0 6\n0000000000 65535 f \n${at.map((p) => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`;
  return new TextEncoder().encode(s);
}
