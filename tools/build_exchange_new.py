#!/usr/bin/env python3
"""exchange/index.html(원본) → exchange/new/list.json · detail.json
원본에 박힌 매물 108건을 자료 파일로 뽑는다. 원본은 읽기만 한다.
 · 전화번호·중개사무소 이름·내부 메모(교환 전략·담당 연락처)는 뽑지 않는다(공개 파일)
 · 급매 = 그 매물 고유의 글에 급매·급처분이 적힌 것만. 42건에 똑같이 붙은 자동 문장은 근거로 쓰지 않고 본문에서도 뺀다
 · 좌표는 원문의 행정동 근사값. 없으면 null(지도에 찍지 않는다)
실행: python tools/build_exchange_new.py"""
import html, json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = open(os.path.join(ROOT, 'exchange/index.html'), encoding='utf-8').read()
PAGES = json.loads(re.search(r'var PAGES=(\{.*?\});?\s*$', SRC, re.M).group(1))
NEW = {str(200 + x['no'] - 48): x for x in json.loads(re.search(r'var NEW=(\[.*?\]);', SRC, re.S).group(1))}
REG = dict(re.findall(r'<a class="card" href="#m(\d{3})" data-k="[^"]*" data-r="([^"]*)"', SRC))
PHONE = re.compile(r'(?:tel[.:]?\s*)?(?<!\d)0\d{1,2}[\s.\-)]{0,2}\d{3,4}[\s.\-]{0,2}\d{4}(?!\d)', re.I)
AGENT = re.compile(r'\s*·?\s*\([^()]*(?:중개|부동산|솔루션|전속|미기재|채팅)[^()]*\)')
BOILER = '실거래 시세 대비 저평가 급매 조건'
URGENT = re.compile(r'급매|급처분|급\s*(?:교환|매매)|<급>')

def one(p, s, d=''):
    m = re.search(p, s, re.S); return m.group(1).strip() if m else d
def clean(s):
    s = html.unescape(re.sub(r'<[^>]+>', ' ', s or ''))
    s = PHONE.sub('', AGENT.sub('', s))
    s = re.sub(r'\[메일수신\]\s*', '', s)
    return re.sub(r'\s+', ' ', s).strip(' ·,')
def paras(s):
    """<b>제목</b> — 내용 … 을 [제목, 내용] 목록으로"""
    out = []
    for i, part in enumerate(re.split(r'<b>(?=[^<]{2,24}</b>\s*—)', s)):
        m = re.match(r'([^<]{2,24})</b>\s*—\s*(.*)', part, re.S) if i else None
        head, body = (clean(m.group(1)), m.group(2)) if m else ('', part)
        body = ' '.join(x for x in re.split(r'(?<=[.!?])\s+', clean(body)) if BOILER not in x)
        if body: out.append([head, body])
    return out

rows, det = [], {}
for k, h in sorted(PAGES.items(), key=lambda x: int(x[0])):
    h = h.split('<div id="p-print">')[0]; id3 = k.zfill(3); n = NEW.get(k)
    title, addr = clean(one(r'<h2>(.*?)</h2>', h)), clean(one(r'class="addr">(.*?)</div>', h))
    if '원문 미기재' in addr: addr = ''
    nums = {clean(a): clean(b) for a, b in re.findall(r'<div><b>(.*?)</b><i>(.*?)</i></div>', one(r'<div class="nums">(.*?)</div></div>', h) + '</div>')}
    co = re.search(r'실사 좌표 ([\d.]+), ([\d.]+)', h)
    secs = {clean(a): [[clean(x), clean(y)] for x, y in re.findall(r'<tr><th>(.*?)</th><td>(.*?)</td></tr>', b, re.S)]
            for a, b in re.findall(r'<details class="sec"><summary><b>(.*?)</b>.*?</summary>(.*?)</details>', h, re.S)}
    rep = [(clean(a), paras(b)) for a, b in re.findall(r'<details class="ri"><summary>(.*?)</summary><div class="rt">(.*?)</div></details>', h, re.S)]
    rep = [[re.sub(r'^\d+\.\s*', '', a).replace(' (결핍)', ''), b] for a, b in rep if b and not re.search('교환 전략|담당 연락처', a)]
    text = title + ' ' + ' '.join(x[1] for _, b in rep for x in b)
    r = dict(id=id3, t=title, a=addr, k=clean(one(r'class="cat">(.*?)<', h)), r=(n or {}).get('reg') or REG.get(id3, ''),
             u=bool(URGENT.search(text)), g=one(r'class="badge g(\w)"', h), ph=not n,
             eq=clean(n['equity']) if n else nums.get('실인수금', ''), pr=clean(n['price']) if n else nums.get('매매가', ''), ltv=nums.get('LTV', ''),
             ll=[float(co.group(1)), float(co.group(2))] if co else None)
    if '%' not in r['ltv'] or r['ltv'].startswith('0.0') and r['eq'] != r['pr']: r['ltv'] = ''     # 빚이 있는데 0% 로 적힌 원문 오류
    r['r'] = {'세종특별자치시': '세종', '제주시': '제주'}.get(r['r'], r['r'])
    rows.append(r)
    det[id3] = dict(land=secs.get('토지이용·지적', []), bld=secs.get('건축물대장', []), rep=rep, badge=clean(one(r'class="badge g\w">(.*?)<', h)))

out = os.path.join(ROOT, 'exchange/new'); os.makedirs(out, exist_ok=True)
for name, d in (('list.json', rows), ('detail.json', det)):
    s = json.dumps(d, ensure_ascii=False, separators=(',', ':'))
    if name == 'list.json': s = s.replace('},{', '},\n{')
    assert not PHONE.search(s), '전화번호가 남음: ' + PHONE.search(s).group()
    open(os.path.join(out, name), 'w', encoding='utf-8', newline='\n').write(s + '\n')
print('매물', len(rows), '· 급매', sum(r['u'] for r in rows), '· 좌표', sum(bool(r['ll']) for r in rows), '· 사진', sum(r['ph'] for r in rows))
