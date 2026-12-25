import subprocess,time,json,re
from playwright.sync_api import sync_playwright
src=open('suntest.py').read();exec(src[src.index('import random') if 'import random' in src else 0:src.index('with sync_playwright()')].replace("exec(","(lambda *_:0)(")) if 0 else None
import random,math;t=src[src.index('random.seed'):src.rindex('with sync_playwright()')];exec(t)
S=subprocess.Popen(['python3','-m','http.server','8140','-d','/home/claude/oneclick'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for W,H,lib,ok in((390,844,'diag3d-v3.js',1),):
        E=[];pg=b.new_page(viewport={'width':W,'height':H},has_touch=W<500);pg.on('pageerror',lambda e:E.append(str(e)[:300]));pg.on('console',lambda m:E.append(m.text[:200]) if m.type=='error' and 'ERR_' not in m.text else None);N=[]
        def rt(r):
            u=r.request.url
            if 'localhost' in u: return r.continue_()
            if 'api.vworld.kr' in u and 'LT_C_BLDGINFO' in u and ok:
                cb=re.search('callback=(\w+)',u).group(1);N.append(1);return r.fulfill(content_type='text/javascript',body=cb+'('+json.dumps({"response":{"status":"OK","result":{"featureCollection":{"features":F}}}})+')')
            r.abort()
        pg.route('**/*',rt)
        pg.route('**/t.html',lambda r:r.fulfill(content_type='text/html; charset=utf-8',body=f'<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><body>x<script src="/shared/{lib}"></script>'))
        pg.goto('http://localhost:8140/t.html');pg.evaluate("()=>{KTSDiag3D.open({addr:'x',lat:37.51975,lon:126.94035,rings:[]})}")
        pg.wait_for_timeout(1500);f=next(x for x in pg.frames if '/landmark/63' in x.url);f.wait_for_function('window.__ready',timeout=90000);f.click('#skip');f.wait_for_function("__s().mode==='free'",timeout=60000)
        f.click('#sunB');f.click('#sun [data-d=동지]');pg.wait_for_timeout(14000);pg.screenshot(path=f's_{W}.png');print(W,f.inner_text('#say'),'|',f.inner_text('#src'),'재기단추',f.is_visible('#pk'),'넘침',f.evaluate('document.documentElement.scrollWidth-innerWidth'),'요청',len(N))
        if ok:
            f.click('#pk');print(f.inner_text('#say'));pg.mouse.click(W*.35,H*.42);pg.wait_for_timeout(1500);print(f.inner_text('#say'));pg.screenshot(path=f's2_{W}.png')
        m0=f.evaluate("document.getElementById('tb').value");f.click('#sp');pg.wait_for_timeout(4000);print('재생',m0,'→',f.evaluate("document.getElementById('tb').value"))
        f.click('#tm button:nth-child(1)');pg.wait_for_timeout(6000);print('밤으로 돌아옴',f.is_visible('#sun'));f.click('#sunB');f.click('#old');pg.wait_for_timeout(600);print('예전화면 열림',pg.query_selector('#kLm3') is None,pg.evaluate("document.body.children.length"),'오류',E);pg.close()
    b.close()
finally:S.kill()
