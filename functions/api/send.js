/**
 * KTS 문자 발송기 — 알리고 MMS 다리 (452 · 2026-12-08)
 * POST /api/send  (multipart/form-data)
 *   receiver, msg, title?, image?(File), testmode?('Y'), rdate?, rtime?, probe?
 * 열쇠는 Cloudflare Pages 환경변수 ALIGO_KEY·ALIGO_ID·ALIGO_SENDER 에만.
 * 키·아이디는 응답에 담지 않고, 번호·본문은 서버에 저장하지 않는다(그대로 통과).
 */
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};
const out = (o, s = 200) => new Response(JSON.stringify(o), {
  status: s, headers: { ...CORS, 'Content-Type': 'application/json;charset=UTF-8' },
});
const bytes = (s) => new TextEncoder().encode(s).length;
const cut = (s, max) => { let o = ''; for (const ch of s) { if (bytes(o + ch) > max) break; o += ch; } return o; };

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function onRequestPost({ request, env }) {
  const key = env.ALIGO_KEY, id = env.ALIGO_ID, sender = env.ALIGO_SENDER;
  if (!key || !id || !sender) {
    /* 200 으로 돌려준다 — 503 이면 브라우저가 콘솔에 오류를 찍는다(지시서 2-4: 키 없음은 정상 상태, 콘솔 0) */
    return out({ ok: false, code: 'no_key', message: '서버에 알리고 열쇠가 아직 없습니다.' }, 200);
  }
  let form;
  try { form = await request.formData(); }
  catch { return out({ ok: false, code: 'bad_request', message: 'multipart/form-data로 보내 주세요.' }, 400); }

  if (form.get('probe')) return out({ ok: true, keySet: true, sender });

  const receiver = String(form.get('receiver') || '').replace(/[^0-9,]/g, '');
  const msg = String(form.get('msg') || '');
  const title = String(form.get('title') || '');
  const photo = form.get('image');
  if (!receiver) return out({ ok: false, code: 'no_receiver', message: '받는 번호가 없습니다.' }, 400);
  if (receiver.split(',').filter(Boolean).length > 1000) {
    return out({ ok: false, code: 'too_many', message: '한 번에 1,000명까지입니다.' }, 400);
  }
  if (!msg) return out({ ok: false, code: 'no_msg', message: '본문이 비었습니다.' }, 400);
  if (bytes(msg) > 2000) return out({ ok: false, code: 'too_long', message: '본문이 2,000바이트를 넘습니다.' }, 400);
  const hasPhoto = photo && typeof photo === 'object' && photo.size > 0;
  if (hasPhoto && photo.size > 300 * 1024) {
    return out({ ok: false, code: 'image_too_big', message: '사진이 300KB를 넘습니다.' }, 413);
  }

  const fd = new FormData();
  fd.set('key', key);
  fd.set('user_id', id);
  fd.set('sender', sender);
  fd.set('receiver', receiver);
  fd.set('msg', msg);
  if (title) fd.set('title', cut(title, 44));
  fd.set('msg_type', hasPhoto ? 'MMS' : (bytes(msg) > 90 ? 'LMS' : 'SMS'));
  if (form.get('rdate')) fd.set('rdate', String(form.get('rdate')));
  if (form.get('rtime')) fd.set('rtime', String(form.get('rtime')));
  if (String(form.get('testmode') || '') === 'Y') fd.set('testmode_yn', 'Y');
  if (hasPhoto) fd.set('image', photo, photo.name || 'photo.jpg');

  let r;
  try { r = await fetch('https://apis.aligo.in/send/', { method: 'POST', body: fd }); }
  catch { return out({ ok: false, code: 'aligo_unreachable', message: '알리고 서버에 닿지 못했습니다.' }, 502); }
  const text = await r.text();
  let j; try { j = JSON.parse(text); }
  catch { return out({ ok: false, code: 'aligo_parse', message: text.slice(0, 200) }, 502); }
  return out({ ok: Number(j.result_code) > 0, ...j });
}
