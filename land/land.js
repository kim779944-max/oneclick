/* 042 /land/ — 상담·제보 보내기. 저장이 꺼져 있거나 실패하면 문자로 보내는 길을 준다 */
(function () {
  'use strict';
  var API = (/pages\.dev$/.test(location.hostname) ? '' : 'https://oneclick-4ex.pages.dev') + '/api/land-lead', TEL = '01020022899';
  Array.prototype.forEach.call(document.querySelectorAll('form.lead'), function (f) {
    var m = f.querySelector('.msg'), b = f.querySelector('button'), E = f.elements;
    function say(t, focus) { m.textContent = t; if (focus) focus.focus(); }
    function sms() {
      m.textContent = '저장이 아직 켜지지 않았습니다. ';
      var a = document.createElement('a'); a.textContent = '문자로 보내기: 010-2002-2899';
      a.href = 'sms:' + TEL + '?body=' + encodeURIComponent('[필지 문의] ' + document.querySelector('h1').textContent + '\n' + E.name.value.trim() + '\n' + E.message.value.trim()); m.appendChild(a);
    }
    f.addEventListener('submit', function (e) {
      e.preventDefault(); if (b.disabled) return;
      var name = E.name.value.trim(), phone = E.phone.value.replace(/[^\d]/g, '');
      if (!name) return say('이름을 적어 주세요.', E.name);
      if (!/^01[016789]\d{7,8}$/.test(phone)) return say('휴대전화 번호를 다시 확인해 주세요. 예: 010-0000-0000', E.phone);
      if (!E.consent.checked) return say('개인정보 수집 동의에 체크해 주세요.', E.consent);
      b.disabled = true; say('보내는 중입니다…');
      fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: f.dataset.type, page: location.pathname, name: name, phone: phone, message: E.message.value.trim(), website: E.website.value, consent: true }) })
        .then(function (r) { return r.json(); })
        .then(function (j) { if (j.ok) { f.reset(); say('접수됐습니다 — 1~2일 안에 연락드립니다.'); } else if (j.code === 'rate') say('잠시 뒤 다시 보내 주세요.'); else sms(); })
        .catch(sms).then(function () { b.disabled = false; });
    });
  });
})();
