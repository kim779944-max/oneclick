/**
 * KTS 원클릭 — 공부 서류 발급 백업 통로 apick (지시서큐 041 · 569-3 · 2026-12-20) · 기본 꺼짐
 *
 *   GET  /api/apick → {ok:true, key:<열쇠·잠금 둘 다 등록됨>}   (값은 절대 돌려주지 않는다)
 *   POST /api/apick {tool, args} → 열쇠 없음: 200 {ok:false, code:'no_key'}
 *        (화면 → 이 주소는 JSON, 이 주소 → 에이픽은 multipart/form-data)
 *
 * · 호출마다 포인트가 차감되는 유료 서비스다. 이 주소는 누구나 부를 수 있으므로
 *   APICK_API_KEY 하나만으로는 열리지 않는다 — APICK_GATE 를 함께 등록하고,
 *   부르는 쪽이 X-KTS-Gate 머리글로 같은 값을 보내야 실제로 호출한다(아니면 'locked').
 * · 손님 화면에 연결하기 전에 결제 확인 절차를 이 자리에 붙인다. 이 파일에 열쇠 문자열 0건.
 */
const TOOLS = ['req_land_register', 'get_land_register', 'req_building_register', 'get_building_register', 'building_use_check',
  'cadastral_map', 'land_info', 'info', 'kras_report'];   /* 717후속 — 지적도 · 토지정보 · 계정정보(무료) · 부동산종합보고서 */
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, X-KTS-Gate' };
const put = (o, status = 200) => Response.json(o, { status, headers: { ...CORS, 'Cache-Control': 'no-store' } });

export async function onRequestOptions() { return new Response(null, { status: 204, headers: CORS }); }

export async function onRequestGet({ env }) { return put({ ok: true, key: !!(env && env.APICK_API_KEY && env.APICK_GATE) }); }

export async function onRequestPost({ request, env }) {
  if (+(request.headers.get('content-length') || 0) > 8192) return put({ ok: false, code: 'too_big' }, 413);
  let b = null;
  try {
    const t = await request.text();
    if (t.length > 8192) return put({ ok: false, code: 'too_big' }, 413);
    b = JSON.parse(t);
  } catch (e) { return put({ ok: false, code: 'bad_request' }, 400); }
  if (!b || !TOOLS.includes(b.tool)) return put({ ok: false, code: 'bad_tool' }, 400);
  const args = b.args === undefined ? {} : b.args;
  if (!args || typeof args !== 'object' || Array.isArray(args)) return put({ ok: false, code: 'bad_request' }, 400);
  const form = new FormData();   /* 717후속 — 값은 글자·숫자·참거짓만 받는다. 빈 값은 보내지 않는다 */
  for (const [k, v] of Object.entries(args)) {
    if (v === null || v === undefined || v === '') continue;
    if (typeof v === 'object') return put({ ok: false, code: 'bad_request' }, 400);
    form.append(k, String(v));
  }
  if (!env || !env.APICK_API_KEY) return put({ ok: false, code: 'no_key' });
  if (!env.APICK_GATE || request.headers.get('X-KTS-Gate') !== env.APICK_GATE) return put({ ok: false, code: 'locked' });
  try {
    const r = await fetch('https://apick.app/rest/' + b.tool, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + env.APICK_API_KEY },   /* Content-Type 은 적지 않는다 — 구분자(boundary)를 fetch 가 붙인다 */
      body: form,
      signal: AbortSignal.timeout(120000)   /* 지적도 발급 실측 61.8초 */
    });
    const j = await r.json().catch(() => null);
    if (j && r.ok) return put({ ok: true, data: j });
    return put({ ok: false, code: r.status === 401 || r.status === 403 ? 'rejected' : 'upstream', status: r.status }, 502);
  } catch (e) { return put({ ok: false, code: 'net' }, 502); }
}
