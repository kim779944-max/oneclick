/**
 * KTS 원클릭 — 공부 서류 발급 백업 통로 apick (지시서큐 041 · 569-3 · 2026-12-20, 721 보완) · 기본 꺼짐
 *
 *   GET  /api/apick → {ok:true, key:<열쇠·잠금 둘 다 등록됨>}   (값은 절대 돌려주지 않는다)
 *   POST /api/apick {tool, args} → 열쇠 없음: 200 {ok:false, code:'no_key'}
 *        · 화면 → 이 주소는 JSON, 이 주소 → 에이픽은 multipart/form-data
 *        · 보고서 PDF(kras_report_pdf)는 이 주소도 PDF 바이트를 그대로 돌려준다(Content-Type: application/pdf)
 *
 * · 호출마다 포인트가 차감되는 유료 서비스다. 이 주소는 누구나 부를 수 있으므로
 *   APICK_API_KEY 하나만으로는 열리지 않는다 — APICK_GATE 를 함께 등록하고,
 *   부르는 쪽이 X-KTS-Gate 머리글로 같은 값을 보내야 실제로 호출한다(아니면 'locked').
 * · 손님 화면에 연결하기 전에 결제 확인 절차를 이 자리에 붙인다. 이 파일에 열쇠 문자열 0건.
 *
 * 721 보완 2건
 *  ① 부동산종합보고서는 한 번에 끝나지 않는다 — /rest/kras_report_jobs 접수 → …/status 상태 → …/pdf 내려받기(3단계).
 *     공개 이름(kras_report·kras_report_status·kras_report_pdf)만 받고 실제 주소는 PATH 에서 붙인다.
 *     'kras_report' 하나만 부르던 옛 호출부도 접수 단계로 그대로 동작한다.
 *  ② 에이픽 응답이 PDF·이미지 같은 바이너리일 때 res.json() 으로 읽다 실패하면 결과를 이미 받고도 오류로 돌려주게 된다.
 *     Content-Type 을 먼저 보고, JSON 이 아니면 바이트를 그대로 내려보낸다(과금된 결과를 잃지 않는다).
 */
const TOOLS = ['req_land_register', 'get_land_register', 'req_building_register', 'get_building_register', 'building_use_check',
  'land_register', 'cadastral_map', 'req_cadastral_map', 'get_cadastral_map', 'building_register',
  'land_info', 'land_zoning_check', 'info',
  'kras_report', 'kras_report_status', 'kras_report_pdf',
  'kras_report_jobs', 'kras_report_jobs/status', 'kras_report_jobs/pdf'];   /* 717후속 — 토지대장·지적도·건축물대장(1·2단계) · 토지정보 · 지역지구 · 계정정보(무료) · 721 부동산종합보고서 3단계 */
/* 721 ① — 부동산종합보고서 실제 주소는 kras_report_jobs 3단계다. 옛 이름(kras_report)은 접수 단계로 그대로 받는다 */
const KRAS = 'kras_report_jobs';
const PATH = { kras_report: KRAS, kras_report_status: KRAS + '/status', kras_report_pdf: KRAS + '/pdf', kras_report_jobs: KRAS, 'kras_report_jobs/status': KRAS + '/status', 'kras_report_jobs/pdf': KRAS + '/pdf' };
/* 제한 시간 120초 — 지적도 발급 실측 61.8초, 부동산종합보고서 PDF 내려받기까지 한 값으로 둔다 */
const TIMEOUT = 120000;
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
  const url = 'https://apick.app/rest/' + (PATH[b.tool] || b.tool);
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + env.APICK_API_KEY },   /* Content-Type 은 적지 않는다 — 구분자(boundary)를 fetch 가 붙인다 */
      body: form,
      signal: AbortSignal.timeout(TIMEOUT)   /* 지적도 발급 실측 61.8초 */
    });
    const ct = (r.headers.get('content-type') || '').toLowerCase();
    if (!r.ok) {   /* 실패는 JSON(사유)로 온다 — 본문을 읽어 사유를 남기되 열쇠·주소는 그대로 두지 않는다 */
      let why = '';
      try { const j0 = await r.json(); why = String(((j0 || {}).data || {}).error || '').slice(0, 120); } catch (e) { }
      return put({ ok: false, code: r.status === 401 || r.status === 403 ? 'rejected' : 'upstream', status: r.status, why: why || undefined }, 502);
    }
    /* 721 ② — PDF·이미지·기타 바이너리는 JSON 으로 읽지 않는다. 과금된 결과를 그대로 흘려보낸다 */
    if (!ct.includes('json')) {
      const buf = await r.arrayBuffer();
      const isPdf = ct.includes('pdf') || (buf.byteLength > 4 && new Uint8Array(buf, 0, 4).every((x, i) => x === [0x25, 0x50, 0x44, 0x46][i]));   /* %PDF */
      return new Response(buf, {
        status: 200,
        headers: {
          ...CORS,
          'Content-Type': isPdf ? 'application/pdf' : (ct || 'application/octet-stream'),
          'Content-Disposition': 'attachment; filename="' + (isPdf ? 'kts-report.pdf' : 'kts-report.bin') + '"',
          'X-KTS-Kind': isPdf ? 'pdf' : 'binary',
          'Cache-Control': 'no-store'
        }
      });
    }
    const j = await r.json().catch(() => null);
    if (j) return put({ ok: true, data: j });
    return put({ ok: false, code: 'upstream', status: r.status }, 502);
  } catch (e) { return put({ ok: false, code: 'net' }, 502); }
}
