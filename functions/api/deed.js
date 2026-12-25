/**
 * KTS 원클릭 — 등기부 유료 열람 자리 (지시서큐 063 · 2026-12-25) · 기본 꺼짐
 *
 *   GET  /api/deed?status=1 → {ok:true, ready:<셋 다 등록됨>, provider:''}   (값은 절대 돌려주지 않는다)
 *   POST /api/deed {addr, units:1|2} → 열쇠 없음: 200 {ok:false, code:'no_key'}
 *
 * · 환경변수(Cloudflare 에만 등록 · 이 파일에 값 0건): DEED_API_KEY · DEED_GATE · DEED_PAY_ON('1') · DEED_PROVIDER
 * · 누구나 부를 수 있는 주소다. 열쇠만으로는 열리지 않고, 결제 확인(DEED_PAY_ON)과 잠금(X-KTS-Gate)이 모두 맞아야 한다.
 * · 2026-09-18 대법원 인터넷등기소(iros.go.kr) 캡차(CAPTCHA) 도입 — 사업자 열람 API 가 그 뒤에도 자동 열람이 되는지
 *   계약·충전 전에 반드시 공급사에 확인한다. 인터넷등기소 직접 수집·매크로는 약관(제17조) 금지라 시도하지 않는다.
 *   막혀 있으면 이 주소는 계속 no_key / not_wired 로 두고, 화면은 등기부 PDF 무료 분석으로 안내한다.
 * · 실제 공급사 응답이 아니면 등기부 내용을 돌려주지 않는다. 주소·소유자·열쇠를 기록(log)하지 않는다.
 */
const PROVIDERS = ['tilko', 'codef'];
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, X-KTS-Gate' };
const put = (o, status = 200) => Response.json(o, { status, headers: { ...CORS, 'Cache-Control': 'no-store' } });
const providerOf = (env) => (PROVIDERS.includes(env && env.DEED_PROVIDER) ? env.DEED_PROVIDER : '');

export async function onRequestOptions() { return new Response(null, { status: 204, headers: CORS }); }

export async function onRequestGet({ env }) {
  return put({ ok: true, ready: !!(env && env.DEED_API_KEY && env.DEED_GATE && env.DEED_PAY_ON === '1'), provider: providerOf(env) });
}

export async function onRequestPost({ request, env }) {
  if (+(request.headers.get('content-length') || 0) > 8192) return put({ ok: false, code: 'too_big' }, 413);
  let b = null;
  try {
    const t = await request.text();
    if (new TextEncoder().encode(t).length > 8192) return put({ ok: false, code: 'too_big' }, 413);
    b = JSON.parse(t);
  } catch (e) { return put({ ok: false, code: 'bad_request' }, 400); }
  const addr = b && typeof b.addr === 'string' ? b.addr.trim() : '';
  if (addr.length < 2 || addr.length > 100 || (b.units !== 1 && b.units !== 2)) return put({ ok: false, code: 'bad_request' }, 400);
  if (!env || !env.DEED_API_KEY) return put({ ok: false, code: 'no_key' });
  if (env.DEED_PAY_ON !== '1') return put({ ok: false, code: 'not_wired' });
  if (!env.DEED_GATE || request.headers.get('X-KTS-Gate') !== env.DEED_GATE) return put({ ok: false, code: 'locked' });
  if (!providerOf(env)) return put({ ok: false, code: 'provider_unset' });
  /* 공급사 호출 자리 — 계약 뒤 응답 형식이 정해지면 여기에 붙인다. 그 전에는 가짜 응답 없이 막아 둔다. */
  return put({ ok: false, code: 'not_wired' });
}
