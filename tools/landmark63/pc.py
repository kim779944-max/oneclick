import subprocess,time
from playwright.sync_api import sync_playwright
S=subprocess.Popen(['python3','-m','http.server','8140','-d','/home/claude/oneclick'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    E=[];pg=b.new_page(viewport={'width':1280,'height':800});pg.set_default_timeout(120000);pg.on('pageerror',lambda e:E.append(str(e)[:300]))
    pg.route('**/*',lambda r:r.continue_() if 'localhost' in r.request.url else r.abort())
    pg.add_init_script("window.__hold=1")
    t=time.time();pg.goto('http://localhost:8140/landmark/63/');pg.wait_for_function('window.__ready');print('준비',round(time.time()-t))
    pg.evaluate("__set(.3)");pg.evaluate("[...document.querySelectorAll('#go button')].map(b=>b.textContent)");print(pg.evaluate("[...document.querySelectorAll('#go button')].map(b=>b.textContent).join()"))
    pg.evaluate("document.getElementById('skip').click()");pg.wait_for_function("__s().mode==='free'")
    pg.evaluate("[...document.querySelectorAll('#go button')].find(b=>b.textContent==='국회의사당').click()");time.sleep(1);pg.wait_for_function("__s().mode==='free'");print(pg.evaluate("__s()"))
    print('넘침',pg.evaluate("document.documentElement.scrollWidth-innerWidth"),'오류',E);b.close()
finally:S.kill()
