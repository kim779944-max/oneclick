"""459 — exchange/index.html(생성물)에 3D 입체 연결 태그를 붙인다. 여러 번 돌려도 한 번만 들어간다.
원래 빌더(output/교환급매물_정비_20261126/build_exchange.py)는 2026-12-09 현재 PC 에서 찾지 못했다 → 빌더를 찾으면
이 태그 블록을 빌더의 </body> 앞 출력에 그대로 옮기면 된다. 매물 108건·PAGES·A4 인쇄 원문은 건드리지 않는다.
    python exchange/build/tour_inject.py
"""
import io, os, sys
P = os.path.join(os.path.dirname(__file__), '..', 'index.html')
MARK = '<!-- 459 tour -->'
BLOCK = (MARK + '\n<link rel="stylesheet" href="/shared/tour.css?v=20261209a">\n'
         '<style>.card .ph .kts-tour-badge{left:auto;right:7px;top:7px;font-size:10px;padding:2px 7px}</style>\n'
         '<script src="/shared/tour-data.js?v=20261209a"></script>\n<script src="/shared/tour.js?v=20261209a"></script>\n'
         '<script src="/exchange/build/exchange-tour.js?v=20261209a"></script>\n')
s = io.open(P, encoding='utf-8', newline='').read()
if MARK in s:
    print('이미 들어 있음'); sys.exit(0)
anchor = '<script src="../helper.js'
assert s.count(anchor) == 1, 'helper.js 줄을 찾지 못함'
s = s.replace(anchor, BLOCK + anchor, 1)
io.open(P, 'w', encoding='utf-8', newline='').write(s)
print('붙임')
