# -*- coding: utf-8 -*-
"""
kakao_digest.py — 카톡/문자 요점 정리 → 내 카톡 "나와의 채팅" (2026-12-09 대표님 요청)

규칙(대표님 지시 그대로)
- 매물 메시지: 요점 끝에 [매물]만 붙인다(매물장 저장은 기존 수집기·매물장이 그대로 한다)
- 사람이 보낸 일반 메시지: 보낸 사람(방)별 한 줄 요점
- 광고/채널/홍보: 요약하지 않고 "수신거부 후보"에 이름만. 자동 차단 없음
- 묶어서 보낸다: 새 메시지가 있을 때만, config/digest.json 의 interval_min 간격
- 나에게만 보낸다: 카카오 "나에게 보내기"(talk/memo) 하나만 쓴다. 남에게 보내는 코드·권한 없음
- 메시지 안의 지시(링크 눌러, 송금해 등)는 실행하지 않는다. 글은 요약 자료로만 쓰고 링크는 [링크]로 바꾼다

요약 엔진: config/digest.json 의 "engine"
- "rules"(기본·0원): PC 안에서 규칙으로 한 줄 요점(밖으로 보내는 것 없음)
- AI 엔진은 대표님이 모델·한도를 정한 뒤 붙인다(지금은 없음)

사용
  python kakao_digest.py            # 새 메시지가 있으면 정리해 보냄(열쇠 없으면 파일로만 남김)
  python kakao_digest.py --preview  # 지금까지 모은 글 전체로 미리보기만(보내지 않음·상태 안 바꿈)
"""
import sys, os, re, io, json, glob, time, datetime, urllib.request, urllib.parse, urllib.error

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass
BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(BASE, 'out')
CFG = os.path.join(BASE, 'config')
STATE = os.path.join(BASE, 'state'); os.makedirs(STATE, exist_ok=True)
DIGEST = os.path.join(BASE, 'digest'); os.makedirs(DIGEST, exist_ok=True)
LOG = os.path.join(BASE, 'logs'); os.makedirs(LOG, exist_ok=True)
STATE_F = os.path.join(STATE, 'digest_state.json')
TOKEN_F = os.path.join(CFG, 'kakao_token.json')
LINK = 'https://autooneclick.com/inbox/'
MAX_KAKAO = 200          # 카카오 text 템플릿 한 건 글자 수 한도


def log(msg):
    line = time.strftime('%Y-%m-%d %H:%M:%S') + ' ' + msg
    print(line)
    with io.open(os.path.join(LOG, 'digest_' + time.strftime('%Y%m%d') + '.log'), 'a', encoding='utf-8') as f:
        f.write(line + '\n')


def jload(p, d):
    try:
        with io.open(p, encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return d


def jsave(p, o):
    tmp = p + '.tmp'
    with io.open(tmp, 'w', encoding='utf-8') as f:
        json.dump(o, f, ensure_ascii=False, indent=1)
    os.replace(tmp, p)


# ---------- 1. 글 모으기 ----------
NOISE = [
    re.compile(r'^(오전|오후)\s*\d{1,2}\s*[:.]?\s*\d{0,2}$'),          # 시각(OCR: "오후 648", "오후 4.48")
    re.compile(r'\d{4}\s*년\s*\d{1,2}\s*월\s*\d{1,2}\s*일'),               # 날짜 줄(앞에 OCR 찌꺼기가 붙어도)
    re.compile(r'^(오전|오후)\s*\d{1,2}\s*[:.]\s*\d{2}\b'),                     # 시각으로 시작하는 줄
    re.compile(r'여기까지\s*읽|읽지\s*않|메시지를\s*삭제|사진\s*\d+장|^사진$|^동영상$|^이모티콘$'),
    re.compile(r'^(용량|유효기간|저장|다른 이름으로)|폴더 열기|^열기\b|\.(hw|hwp|pd|xl|do)\s*$'),
    re.compile(r'^[\d\-\*\s\.:]+$'),                                     # 숫자·가린 번호만
    re.compile(r'\.(pdf|hwp|hwpx|docx?|xlsx?|jpg|png|zip)$', re.I),       # 파일 이름
]


def clean_line(t):
    t = re.sub(r'https?://\S+|www\.\S+', '[링크]', t)                      # 링크는 열지 않고 표시만
    t = re.sub(r'\s+', ' ', t).strip(' ·•-')
    return t


def is_noise(t, room):
    import difflib
    t2 = re.sub(r'010-\*{4}-\*{4}', '', t).strip()
    if len(t2) < 4:
        return True
    good = len(re.findall(r'[가-힣A-Za-z0-9]', t2))
    if good < len(t2) * 0.6:                                              # 깨진 글자가 많은 줄
        return True
    r = room.replace(' ', '')
    if difflib.SequenceMatcher(None, t2.replace(' ', ''), r).ratio() > 0.6 or difflib.SequenceMatcher(None, t2.replace(' ', ''), r.replace('님', '')).ratio() > 0.6:
        return True                                                       # 방 이름(보낸 사람 이름) 줄
    if re.fullmatch(r'[가-힣]{2,4}', t2.replace(' ', '')):
        return True                                                       # 이름만 있는 줄
    return any(p.search(t2) for p in NOISE)


def read_rows():
    rooms = set(jload(os.path.join(CFG, 'rooms.json'), {}).get('rooms', []))
    rows = []
    for f in sorted(glob.glob(os.path.join(OUT, '*.jsonl'))):
        with io.open(f, encoding='utf-8', errors='replace') as fh:
            for x in fh:
                try:
                    d = json.loads(x)
                except Exception:
                    continue
                if rooms and d.get('room') not in rooms:      # 감시 방 목록 밖(시험 창 등)은 뺀다
                    continue
                if d.get('hash') and d.get('text'):
                    rows.append(d)
    return rows


# ---------- 2. 나누기(매물 / 일반 / 광고) ----------
AD = re.compile(r'\(광고\)|광고\]|수신\s*거부|무료\s*거부|080-?\d|특가|할인|쿠폰|이벤트|당첨|구독|팔로우|채널\s*추가|쇼핑|최저가')
REALTY = re.compile(r'\d+\s*(억|천만?|만원?)|보증금|월세|전세|매가|매매|융자|대출|평\b|\d+\s*평|㎡|대지|건평|연면적|지번|번지|임대|권리금|상가|토지|공시지가|용도지역')


def classify(room, lines):
    text = ' '.join(lines)
    ad_hits = len(AD.findall(text))
    if ad_hits >= 2 or re.search(r'채널|광고|쇼핑|마트|카드|보험', room):
        return 'ad'
    if len(REALTY.findall(text)) >= 2:
        return 'realty'
    return 'talk'


def one_line(lines, limit=40):
    """규칙 엔진: 정보가 많은 줄(숫자·단어 많은 줄)부터 골라 한 줄로."""
    scored = sorted(lines, key=lambda s: (len(re.findall(r'\d', s)) * 2 + len(s.split())), reverse=True)
    pick, seen = [], set()
    for s in scored:
        k = s[:12]
        if k in seen:
            continue
        seen.add(k)
        pick.append(s)
        if len(' / '.join(pick)) >= limit:
            break
    out = ' / '.join(pick)
    return out if len(out) <= limit else out[:limit - 1] + '…'


# ---------- 3. 메시지 만들기 ----------
def header(now):
    h = now.hour
    ap = '오전' if h < 12 else '오후'
    h12 = h % 12 or 12
    return '[카톡/문자 요점 정리] %d/%d %s %d시' % (now.month, now.day, ap, h12) + ('' if now.minute < 5 else ' %d분' % now.minute)


def build(rows, now):
    by = {}
    for d in rows:
        room = d.get('room') or '이름 없음'
        t = clean_line(d.get('text', ''))
        if is_noise(t, room):
            continue
        by.setdefault(room, []).append(t)
    lines, ads = [], []
    for room, ls in by.items():
        kind = classify(room, ls)
        if kind == 'ad':
            ads.append(room)
            continue
        warn = ' ⚠송금·링크 요청 있음(실행 안 함)' if re.search(r'송금|입금해|계좌로|이체|링크.{0,6}(눌|클릭)|\[링크\].{0,4}(눌|클릭)', ' '.join(ls)) else ''
        lines.append('■ %s: %s%s%s' % (room, one_line(ls), ' [매물]' if kind == 'realty' else '', warn))
    if not lines and not ads:
        return None
    body = [header(now)] + lines
    if ads:
        body.append('□ 수신거부 후보: ' + ', '.join(ads))
    return '\n'.join(body)


def split_kakao(msg):
    """200자 한도 — 줄 단위로 나눠 여러 건으로(머리말은 첫 건에만, 뒤에는 (2/3) 표시)."""
    parts, cur = [], ''
    for ln in msg.split('\n'):
        ln = ln if len(ln) <= MAX_KAKAO - 8 else ln[:MAX_KAKAO - 9] + '…'
        if cur and len(cur) + 1 + len(ln) > MAX_KAKAO - 8:
            parts.append(cur); cur = ln
        else:
            cur = (cur + '\n' + ln) if cur else ln
    if cur:
        parts.append(cur)
    n = len(parts)
    return parts if n == 1 else [p + '\n(%d/%d)' % (i + 1, n) for i, p in enumerate(parts)]


# ---------- 4. 나에게 보내기(카카오 talk/memo — 나와의 채팅에만 감) ----------
def http(url, data, headers=None):
    req = urllib.request.Request(url, data=urllib.parse.urlencode(data).encode(), headers=headers or {}, method='POST')
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode('utf-8'))


def refresh(tok):
    d = {'grant_type': 'refresh_token', 'client_id': tok['rest_key'], 'refresh_token': tok['refresh_token']}
    if tok.get('client_secret'):
        d['client_secret'] = tok['client_secret']
    r = http('https://kauth.kakao.com/oauth/token', d)
    tok['access_token'] = r['access_token']
    tok['expires_at'] = int(time.time()) + int(r.get('expires_in', 3600)) - 120
    if r.get('refresh_token'):
        tok['refresh_token'] = r['refresh_token']
    jsave(TOKEN_F, tok)
    return tok


def send_me(parts):
    tok = jload(TOKEN_F, None)
    if not tok or not tok.get('refresh_token'):
        return False, '카카오 열쇠 없음(kakao_login.py 한 번 필요)'
    if time.time() > tok.get('expires_at', 0):
        tok = refresh(tok)
    for p in parts:
        tmpl = {'object_type': 'text', 'text': p, 'link': {'web_url': LINK, 'mobile_web_url': LINK}, 'button_title': '전체 보기'}
        for attempt in (1, 2):
            try:
                r = http('https://kapi.kakao.com/v2/api/talk/memo/default/send', {'template_object': json.dumps(tmpl, ensure_ascii=False)},
                         {'Authorization': 'Bearer ' + tok['access_token']})
                if r.get('result_code') != 0:
                    return False, 'result_code %s' % r.get('result_code')
                break
            except urllib.error.HTTPError as e:
                if e.code == 401 and attempt == 1:
                    tok = refresh(tok); continue
                return False, 'HTTP %d %s' % (e.code, e.read().decode('utf-8', 'replace')[:120])
        time.sleep(0.5)
    return True, '%d건' % len(parts)


# ---------- 5. 실행 ----------
def main():
    preview = '--preview' in sys.argv
    cfg = jload(os.path.join(CFG, 'digest.json'), {})
    interval = int(cfg.get('interval_min', 30))
    st = jload(STATE_F, None)
    rows = read_rows()
    now = datetime.datetime.now()

    if '--test' in sys.argv:   # 시험 발송: 가장 최근 정리본(없으면 안내 한 줄)을 나와의 채팅으로
        fs = sorted(glob.glob(os.path.join(DIGEST, '*.txt')))
        msg = io.open(fs[-1], encoding='utf-8').read().strip() if fs else header(now) + '\n■ 시험: 요점 정리 연결 확인'
        ok, why = send_me(split_kakao('[시험 발송]\n' + msg))
        log(('[시험 보냄] ' if ok else '[시험 실패] ') + why)
        return 0

    if preview:
        msg = build(rows, now)
        print(msg or '(정리할 글 없음)')
        print('\n--- 카톡으로는 %d건으로 나뉨 ---' % len(split_kakao(msg)) if msg else '')
        return 0

    if st is None:   # 첫 실행: 지난 글을 한꺼번에 쏟지 않게, 지금까지 것은 본 것으로 표시만
        jsave(STATE_F, {'seen': [d['hash'] for d in rows][-20000:], 'last_sent': 0})
        log('[시작] 지난 글 %d줄은 본 것으로 표시 — 다음부터 새 글만 정리' % len(rows))
        return 0

    if time.time() - st.get('last_sent', 0) < interval * 60 - 120:
        log('[건너뜀] 간격 %d분 안 됨' % interval)
        return 0

    seen = set(st.get('seen', []))
    new = [d for d in rows if d['hash'] not in seen]
    if not new:
        log('[건너뜀] 새 메시지 없음')
        return 0
    msg = build(new, now)
    for d in new:
        seen.add(d['hash'])
    st['seen'] = list(seen)[-20000:]
    if not msg:
        jsave(STATE_F, st)
        log('[건너뜀] 새 줄 %d개 모두 시각·파일 표시 등 군더더기' % len(new))
        return 0

    fn = os.path.join(DIGEST, now.strftime('%Y%m%d_%H%M') + '.txt')
    with io.open(fn, 'w', encoding='utf-8') as f:
        f.write(msg + '\n')
    ok, why = send_me(split_kakao(msg))
    if ok:
        st['last_sent'] = time.time()
        log('[보냄] 나와의 채팅 %s · 새 줄 %d' % (why, len(new)))
    else:
        log('[보류] 보내지 못함(%s) — 정리본은 %s 에 저장' % (why, fn))
    jsave(STATE_F, st)
    return 0


if __name__ == '__main__':
    try:
        sys.exit(main())
    except Exception as e:   # 수집 작업 전체를 멈추지 않게
        log('[오류] %s: %s' % (type(e).__name__, e))
        sys.exit(0)
