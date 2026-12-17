/**
 * KTS 원클릭 — 3D 입체 투어 공유 링크 (464 · 2026-12-09)
 * POST /api/tour  {tid, type:'multi'|'single'|'pano'|'360', title, spaces:[{name,yaw,hotspots}], limit, images:['data:image/jpeg;base64,…']}
 *   → {ok:true, id, url:'https://autooneclick.com/tour/view.html?id=<id>'}
 * GET  /api/tour?id=<id>  → {ok:true, tour:{id,tid,type,title,spaces:[{name,img:'data:…',…}],updated}}
 * 저장소: Cloudflare KV 바인딩 TOURS (키: tour:<id>). 없으면 {ok:false, code:'kv_missing'} — 페이지는 zip 내려받기로 넘어간다.
 * 바인딩 등록: Cloudflare 대시보드 → Workers & Pages → oneclick-4ex → Settings → Functions
 *             → KV namespace bindings → 변수 이름 TOURS → 저장 → 재배포
 * 466: GET /api/tour?id=<id>&img=<n> → 저장된 n번째 사진을 JPEG 바이트로(og:image용). 저장소가 없으면 /icon.png 로 302.
 * 제한: 사진 1~6장 · 장당 1.2MB(압축본) · 개인정보 받지 않음(사진·공간 이름·매물 번호·제목만)
 */
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
const out = (o, s = 200, cache = 'no-store') => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json;charset=UTF-8', 'Cache-Control': cache } });
const SITE = 'https://autooneclick.com/tour/view.html?id=';
const SHARE = 'https://oneclick-4ex.pages.dev/tour/s/';   /* 466 — 카톡·문자 미리보기(og) 담당. autooneclick.com 은 정적이라 매물별 og 를 못 준다 */
const TYPES = ['multi', 'single', 'pano', '360'];
const MAX_IMG = 6, MAX_BYTES = 1280 * 1024;           /* 479 — 1.2MB + 여유 (6장×1.2MB×4/3 ≈ 9.6MB < KV 25MB) */
const IMG_RE = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/;
const ID_RE = /^[A-Za-z0-9_-]{4,40}$/;
const TTL = 60 * 60 * 24 * 400;                         /* 400일 뒤 자동 정리 */

const clip = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
function newId() {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789', u = new Uint8Array(9);
  crypto.getRandomValues(u);
  return 'T' + Array.from(u, (x) => a[x % a.length]).join('');
}

export async function onRequestOptions() { return new Response(null, { status: 204, headers: CORS }); }

export async function onRequestPost({ request, env }) {
  const kv = env.TOURS;
  if (!kv) return out({ ok: false, code: 'kv_missing', msg: '공유 저장소(TOURS)가 아직 연결되지 않았습니다.' });
  let b; try { b = await request.json(); } catch (_) { return out({ ok: false, code: 'bad_json' }, 400); }
  const type = TYPES.indexOf(b.type) >= 0 ? b.type : 'multi';
  const imgs = Array.isArray(b.images) ? b.images : [];
  if (!imgs.length) return out({ ok: false, code: 'no_image', msg: '사진이 없습니다.' }, 400);
  if (imgs.length > MAX_IMG) return out({ ok: false, code: 'too_many', msg: '사진은 6장까지입니다.' }, 400);
  for (let i = 0; i < imgs.length; i++) {
    const m = IMG_RE.exec(String(imgs[i] || ''));
    if (!m) return out({ ok: false, code: 'bad_image', msg: (i + 1) + '번째 사진 형식이 맞지 않습니다.' }, 400);
    const bytes = Math.floor(m[2].length * 3 / 4);
    if (bytes > MAX_BYTES) return out({ ok: false, code: 'too_big', msg: (i + 1) + '번째 사진이 1.2MB를 넘습니다.' }, 400);
  }
  const use = type === 'multi' ? imgs : imgs.slice(0, 1);
  const sp = Array.isArray(b.spaces) ? b.spaces : [];
  const spaces = use.map((img, i) => {
    const s = sp[i] || {}, o = { name: clip(s.name, 20) || (type === 'multi' ? '공간 ' + (i + 1) : ''), img,   /* 032 — 1장·파노라마·360은 빈 이름 그대로 */ yaw: Number(s.yaw) || 0 };
    if (type === 'multi' && Array.isArray(s.hotspots)) {
      o.hotspots = s.hotspots.slice(0, 4).map((h) => ({ to: Math.max(0, Math.min(use.length - 1, h.to | 0)), x: Math.max(0, Math.min(1, +h.x || 0.8)), y: Math.max(0, Math.min(1, +h.y || 0.5)), label: clip(h.label, 20) }));
    }
    return o;
  });
  const now = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const id = newId();
  const t = { id, tid: clip(b.tid, 24).replace(/[^A-Za-z0-9_-]/g, ''), addr: clip(b.addr, 60), type, title: clip(b.title, 40), spaces, updated: now, created: Date.now() };
  if (type === 'single') t.limit = Math.max(20, Math.min(60, +b.limit || 45));   /* 032 — 화면(20~60)과 같은 범위 */
  try { await kv.put('tour:' + id, JSON.stringify(t), { expirationTtl: TTL }); }
  catch (e) { return out({ ok: false, code: 'store_error', msg: '저장하지 못했습니다. 잠시 뒤 다시 눌러 주세요.' }); }
  return out({ ok: true, id, url: SITE + id, share: SHARE + id, n: spaces.length, type });
}

export async function onRequestGet({ request, env }) {
  const kv = env.TOURS;
  const sp = new URL(request.url).searchParams, id = sp.get('id') || '', img = sp.get('img');
  if (img != null) {                                       /* 466 — og:image 로 쓸 사진 바이트 */
    const icon = () => Response.redirect('https://autooneclick.com/icon.png', 302);
    if (!kv || !ID_RE.test(id)) return icon();
    let raw = null; try { raw = await kv.get('tour:' + id); } catch (_) { return icon(); }
    if (!raw) return icon();
    let tt; try { tt = JSON.parse(raw); } catch (_) { return icon(); }
    const s = (tt.spaces || [])[Math.max(0, Math.min(5, img | 0))] || (tt.spaces || [])[0];
    const m = s && IMG_RE.exec(String(s.img || ''));
    if (!m) return icon();
    const bin = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
    return new Response(bin, { headers: { ...CORS, 'Content-Type': 'image/' + m[1], 'Cache-Control': 'public, max-age=86400' } });
  }
  if (!kv) return out({ ok: false, code: 'kv_missing' });
  if (!ID_RE.test(id)) return out({ ok: false, code: 'bad_id' });
  let v = null; try { v = await kv.get('tour:' + id); } catch (_) { return out({ ok: false, code: 'store_error' }); }
  if (!v) return out({ ok: false, code: 'not_found' });
  let t; try { t = JSON.parse(v); } catch (_) { return out({ ok: false, code: 'store_error' }); }
  delete t.created;
  return out({ ok: true, tour: t }, 200, 'public, max-age=300');
}
