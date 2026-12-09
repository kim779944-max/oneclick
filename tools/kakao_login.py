# -*- coding: utf-8 -*-
"""
kakao_login.py — 카카오 "나에게 보내기" 열쇠를 한 번 받아 이 PC에만 저장(config/kakao_token.json)
- 대표님이 직접 실행한다. REST API 키는 이 창에 직접 입력(저장소·로그에 남지 않음)
- 동의 항목은 talk_message(카카오톡 메시지 전송 = 나에게 보내기) 하나만 요청한다. 친구에게 보내기 권한은 요청하지 않는다
- 카카오 개발자 앱 설정: [카카오 로그인] 켜기 · Redirect URI = http://localhost:5179/cb
  · [동의항목] 카카오톡 메시지 전송 · [플랫폼 > Web] 사이트 도메인 = https://autooneclick.com
"""
import io, os, sys, json, time, getpass, threading, webbrowser, urllib.parse, urllib.request
from http.server import HTTPServer, BaseHTTPRequestHandler

BASE = os.path.dirname(os.path.abspath(__file__))
TOKEN_F = os.path.join(BASE, 'config', 'kakao_token.json')
REDIRECT = 'http://localhost:5179/cb'
CODE = {}


class H(BaseHTTPRequestHandler):
    def do_GET(self):
        q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
        CODE['code'] = (q.get('code') or [''])[0]
        CODE['err'] = (q.get('error_description') or q.get('error') or [''])[0]
        self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8'); self.end_headers()
        self.wfile.write('<h2>카카오 연결이 끝났습니다. 이 창을 닫으셔도 됩니다.</h2>'.encode('utf-8'))

    def log_message(self, *a):
        pass


def main():
    rest = os.environ.pop('KAKAO_REST_KEY', '').strip() or getpass.getpass('카카오 REST API 키(입력 내용은 화면에 안 보입니다): ').strip()
    secret = os.environ.pop('KAKAO_CLIENT_SECRET', '').strip() if 'KAKAO_REST_KEY_SET' in os.environ else getpass.getpass('Client Secret(안 쓰면 그냥 Enter): ').strip()
    if not rest:
        print('키가 비었습니다.'); return 1
    srv = HTTPServer(('127.0.0.1', 5179), H)
    threading.Thread(target=srv.handle_request, daemon=True).start()
    url = 'https://kauth.kakao.com/oauth/authorize?' + urllib.parse.urlencode(
        {'client_id': rest, 'redirect_uri': REDIRECT, 'response_type': 'code', 'scope': 'talk_message'})
    print('브라우저에서 카카오 로그인·동의를 해 주세요...')
    webbrowser.open(url)
    for _ in range(300):
        if 'code' in CODE:
            break
        time.sleep(1)
    if not CODE.get('code'):
        print('동의를 받지 못했습니다:', CODE.get('err') or '시간 초과'); return 1
    d = {'grant_type': 'authorization_code', 'client_id': rest, 'redirect_uri': REDIRECT, 'code': CODE['code']}
    if secret:
        d['client_secret'] = secret
    r = json.loads(urllib.request.urlopen(urllib.request.Request(
        'https://kauth.kakao.com/oauth/token', data=urllib.parse.urlencode(d).encode(), method='POST'), timeout=20).read().decode())
    tok = {'rest_key': rest, 'client_secret': secret, 'access_token': r['access_token'], 'refresh_token': r['refresh_token'],
           'expires_at': int(time.time()) + int(r.get('expires_in', 3600)) - 120, 'scope': r.get('scope', '')}
    with io.open(TOKEN_F, 'w', encoding='utf-8') as f:
        json.dump(tok, f, ensure_ascii=False)
    print('저장했습니다:', TOKEN_F)
    if 'talk_message' not in tok['scope']:
        print('주의: talk_message 동의가 빠졌습니다. 동의항목에서 "카카오톡 메시지 전송"을 켜고 다시 실행해 주세요.')
        return 1
    print('나와의 채팅으로 시험 발송을 보냅니다...')
    import subprocess
    subprocess.call([sys.executable, os.path.join(BASE, 'kakao_digest.py'), '--test'])
    return 0


if __name__ == '__main__':
    try:
        code = main()
    except Exception as e:
        body = ''
        try:
            body = e.read().decode('utf-8', 'replace')[:300]
        except Exception:
            pass
        print('오류:', type(e).__name__, e, body); code = 1
    if 'KAKAO_REST_KEY_SET' not in os.environ:
        try:
            input('\nEnter 를 누르면 창이 닫힙니다...')
        except Exception:
            pass
    sys.exit(code)
