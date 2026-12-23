"""앱 화면으로 시험용 웹판을 만든다: python mkweb.py <출력 폴더>"""
import io, re, sys, pathlib
S = pathlib.Path(__file__).resolve().parent
R = S.parents[2]
A = R / 'apk/thetongyeok/app/src/main/assets'
OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
APK = 'https://github.com/kim779944-max/oneclick/releases'
rd = lambda p: io.open(p, encoding='utf-8').read()
# 본 페이지(/thetongyeok/)와 저장 칸이 섞이지 않게
own = lambda t: re.sub(r"thetongyeok\.(v\d*|splitTrial|packWifi|movievoice|sound|ui)\b", r"thetongyeok-test.\1", t)
h = rd(R / 'thetongyeok/index.html')
h, n = re.subn(r'<link rel="manifest"[^>]*>', '<meta name="robots" content="noindex,nofollow">', h); assert n == 1
h, n = re.subn(r'<title>.*?</title>', '<title>더통역 시험용 웹판</title>', h, flags=re.S); assert n == 1
# 결제·설치 띠 등 홈페이지용 덧붙임은 뺀다(앱과 같은 화면)
i = h.index('<script>window.KTS_UX_CFG'); tail = h[i:]
end = tail.rindex('</script>') + 9
h = h[:i] + ''.join('<script src="%s"></script>\n' % f for f in ('app-langs.js', 'app-inject.js', 'app-main.js')) \
    + "<script>window.__ktsWebBar('%s');</script>\n" % APK + tail[end:]
j = h.index('<script>'); h = h[:j] + '<script src="web.js"></script>\n' + h[j:]
def wr(n, t): io.open(OUT / n, 'w', encoding='utf-8', newline='\n').write(t)
wr('index.html', own(h)); wr('web.js', rd(S / 'web_shim.js'))
for f in ('app-langs.js', 'app-inject.js', 'app-main.js'): wr(f, own(rd(A / f)))
left = set(re.findall(r"thetongyeok\.[a-zA-Z0-9]+", ''.join(rd(OUT / f.name) for f in OUT.iterdir())))
print('ok', left)
