/* 731 (시야 2027-01-01) — 회원 상태·로그인 칸·저장/인쇄 풀기. /pay/ · /my/ · /billing/ · /kakao/ 가 같이 쓴다
   잔액·주문은 서버가 정본이고, 여기 남기는 것은 '충전 회원 표시' 하나뿐이다 */
(function (w, d) {
  'use strict';
  var FLAG = 'kts_paid_v1', paid = false;
  function get(k) { try { return w.localStorage.getItem(k); } catch (e) { return null; } }
  function put(k, v) { try { v == null ? w.localStorage.removeItem(k) : w.localStorage.setItem(k, v); } catch (e) { } }
  paid = +get(FLAG) > Date.now() - 864e5;   /* 화면이 뜨자마자 쓸 값. 하루 지나면 서버에 다시 물을 때까지 잠근다 */
  function call(url, b, head) {
    var o = b ? { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, head || {}), body: JSON.stringify(b) } : {};
    o.cache = 'no-store'; o.credentials = 'same-origin';
    return w.fetch(url, o).then(function (r) { return r.json(); }).then(function (j) { return j || { ok: false, net: true }; }, function () { return { ok: false, net: true, error: '연결이 끊겼어요. 잠시 뒤 다시 해 주세요.' }; });
  }
  function me() { return call('/api/member').then(function (j) { if (j.ok) { paid = !!j.paid; put(FLAG, paid ? String(Date.now()) : null); } return j; }); }
  function hook() { if (w.KtsShell && w.KtsShell.lock) w.KtsShell.lock.setPaidCheck(function () { return paid; }); }
  hook(); d.addEventListener('DOMContentLoaded', hook);
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function won(n) { return Number(n || 0).toLocaleString('ko-KR') + '원'; }
  /** 로그인 칸을 el 안에 그린다. 끝나면 done() */
  function login(el, st, done) {
    var tok = get('kts_master_tok');
    el.innerHTML = '<h2>휴대폰 번호로 시작하기</h2><p class="m">충전금과 영수증을 안전하게 보관하려고 확인해요. 비밀번호는 없어요.</p>'
      + '<form class="lf1" style="margin-top:10px"><label class="m" for="lfP">휴대폰 번호</label><input class="in" id="lfP" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="010-0000-0000" maxlength="13"><button class="go" type="submit">인증번호 받기</button></form>'
      + '<form class="lf2" hidden style="margin-top:10px"><label class="m" for="lfC">문자로 받은 숫자 6자리</label><input class="in" id="lfC" inputmode="numeric" autocomplete="one-time-code" maxlength="6"><button class="go" type="submit">확인</button></form>'
      + '<p class="er" role="alert"></p>' + (tok ? '<button type="button" class="b2 lfA">관리자로 시험하기 (문자 없이)</button>' : '');
    var f1 = el.querySelector('.lf1'), f2 = el.querySelector('.lf2'), er = el.querySelector('.er'), p = el.querySelector('#lfP'), c = el.querySelector('#lfC'), a = el.querySelector('.lfA');
    if (!st.sms) { f1.querySelector('button').disabled = true; er.textContent = '문자 인증을 준비하고 있어요.'; }
    p.addEventListener('input', function () { var v = p.value.replace(/\D/g, '').slice(0, 11); p.value = v.length > 7 ? v.slice(0, 3) + '-' + v.slice(3, 7) + '-' + v.slice(7) : v.length > 3 ? v.slice(0, 3) + '-' + v.slice(3) : v; });
    function send(f, b, h) { var t = f && f.querySelector('button'); if (t) t.disabled = true; er.textContent = ''; return call('/api/member', b, h).then(function (j) { if (t) t.disabled = false; if (!j.ok) er.textContent = j.error || '다시 해 주세요.'; return j.ok; }); }
    f1.addEventListener('submit', function (e) { e.preventDefault(); send(f1, { action: 'code', phone: p.value }).then(function (ok) { if (ok) { f2.hidden = false; f1.querySelector('button').textContent = '인증번호 다시 받기'; c.focus(); } }); });
    f2.addEventListener('submit', function (e) { e.preventDefault(); send(f2, { action: 'verify', phone: p.value, code: c.value.replace(/\D/g, '') }).then(function (ok) { if (ok) done(); }); });
    if (a) a.addEventListener('click', function () { send(null, { action: 'admin' }, { 'x-kts-master': tok }).then(function (ok) { if (ok) done(); }); });
  }
  function logout() { put(FLAG, null); paid = false; return call('/api/member', { action: 'logout' }); }
  w.KTSM = { call: call, me: me, login: login, logout: logout, esc: esc, won: won, paid: function () { return paid; } };
  if (d.currentScript && d.currentScript.getAttribute('data-auto') === '1') me();
})(window, document);
