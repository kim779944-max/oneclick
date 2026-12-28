// tools/kakao-print-check.mjs — /kakao/ 다필지·단일 [미리보기 → 저장·인쇄] 회귀 (683 · 2026-12-28)
//   node tools/kakao-print-check.mjs [그림 저장 폴더]
// 외부 호출 0 — 화면은 저장소 파일, 지도·대장 응답과 위성 타일은 모두 지어낸 값이다.
import {createRequire} from 'module';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const {chromium}=createRequire(import.meta.url)('playwright');
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
const P={'효촌리 510-1':{n:0,no:'510-1',mok:'전',ar:1521,yr:'2026',jg:98200},'효촌리 510-2':{n:1,no:'510-2',mok:'전',ar:1044,jg:96100},'효촌리 2':null,'신하리 162':{n:3,no:'162',mok:'임',ar:3305,jg:21000},'신하리 163':{n:4,no:'163',mok:'전',ar:900,jg:31000},'효촌리 산12-2':{n:7,no:'산 12-2',mok:'임',ar:4000,jg:9100},'효촌리 산12-1':{n:6,no:'산 12-1',mok:'임',ar:5000,jg:9000}};
const X0=126.98,Y0=37.83,D=.0005;
const list=Object.entries(P).filter(x=>x[1]).map(([k,v])=>({k,...v,pnu:'41630330'+String(1000+v.n)+'1'+String(v.n).padStart(6,'0'),x:X0+v.n*D,y:Y0}));
list.forEach(v=>v.pnu=v.pnu.padEnd(19,'0'));
for(let i=0;i<9;i++)if(!list.some(v=>v.n===i))list.push({k:'n'+i,n:i,no:String(500+i),mok:'답',ar:800,jg:50000,pnu:('41630330999'+i).padEnd(19,'0'),x:X0+i*D,y:Y0});
const ft=v=>({properties:{pnu:v.pnu,jibun:v.no+' '+v.mok,jiga:String(v.jg),gosi_year:'2026',addr:v.k},geometry:{type:'Polygon',coordinates:[[[v.x,v.y],[v.x+D*.96,v.y+.00005],[v.x+D*.9,v.y+.0006],[v.x+.00004,v.y+.00052],[v.x,v.y]]]}});
async function open(o={}){
 const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:o.w||1280,height:900}}),pg=await ctx.newPage(),err=[],log=[];
 pg.on('pageerror',e=>err.push(e.message));pg.on('console',m=>m.type()==='error'&&err.push(m.text().slice(0,200)));
 const tile=await pg.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.fillStyle='#4d6b3f';g.fillRect(0,0,256,256);for(let i=0;i<60;i++){g.fillStyle=i%2?'#5d7c4a':'#3f5b35';g.fillRect((i*53)%256,(i*97)%256,30,22)}return c.toDataURL('image/png').split(',')[1]});
 await ctx.route('**/*',async r=>{const u=new URL(r.request().url()),q=u.searchParams;
  if(u.hostname==='autooneclick.com'){let p=decodeURIComponent(u.pathname);if(p.endsWith('/'))p+='index.html';const f=fileURLToPath(new URL('..',import.meta.url))+p;return fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:mime[path.extname(p)]||'application/octet-stream'}):r.fulfill({status:404,body:''})}
  if(u.hostname==='api.vworld.kr'){
   if(/wmts/.test(u.pathname)){log.push('tile');return o.noTile?r.abort():r.fulfill({body:Buffer.from(tile,'base64'),contentType:'image/png',headers:{'access-control-allow-origin':'*'}})}
   let a={};const s=q.get('service');
   if(o.slow)await new Promise(k=>setTimeout(k,o.slow));if(s==='address'){const ad=q.get('address');log.push(ad);const v=list.find(v=>ad.replace(/산\s+/,'산').endsWith(v.k));a={response:v&&q.get('type')==='parcel'?{status:'OK',refined:{text:ad,structure:{level4LC:v.pnu}},result:{point:{x:String(v.x+D*.4),y:String(v.y+.0002)}}}:{status:'NOT_FOUND'}}}
   else if(s==='data'){const g=q.get('geomFilter'),d=q.get('data');let F=[];if(d==='LP_PA_CBND_BUBUN'){const n=g.match(/[\d.]+/g).map(Number);F=/^POINT/.test(g)?list.filter(v=>n[0]>=v.x&&n[0]<v.x+D).map(ft):list.map(ft)}a={response:F.length?{status:'OK',result:{featureCollection:{features:F}}}:{status:'NOT_FOUND'}}}
   else{const v=list.find(v=>v.pnu===q.get('pnu'))||{};const W=(k,f)=>({[k]:{field:f,totalCount:String(f.length)}});
    if(/ladfrlList/.test(u.pathname))a={ladfrlVOList:{ladfrlVOList:[{pnu:v.pnu,ldCodeNm:'경기도 양주시 광적면 효촌리',mnnmSlno:v.no,regstrSeCodeNm:/산/.test(v.no)?'임야대장':'토지대장',lndcgrCodeNm:({전:'전',임:'임야',답:'답'})[v.mok],lndpclAr:String(v.ar),posesnSeCodeNm:'개인',lastUpdtDt:'2026-12-01'}]}};
    else if(/Characteristics/.test(u.pathname))a=W('landCharacteristicss',[{stdrYear:'2026',pblntfPclnd:String(v.jg),lndpclAr:String(v.ar),lndcgrCodeNm:v.mok,ladUseSittnNm:'전',tpgrphHgCodeNm:'완경사',tpgrphFrmCodeNm:'사다리형',roadSideCodeNm:'세로(가)',prposArea1Nm:'계획관리지역'}]);
    else if(/LandUse/.test(u.pathname))a=W('landUses',[{cnflcAtNm:'포함',prposAreaDstrcCodeNm:'계획관리지역',prposAreaDstrcCode:'UQB300'},{cnflcAtNm:'포함',prposAreaDstrcCodeNm:'가축사육제한구역',prposAreaDstrcCode:'UBN100'}]);
    else a=W('landMoves',[])}
   return r.fulfill({body:q.get('callback')+'('+JSON.stringify(a)+')',contentType:'text/javascript'})}
  if(/gov-proxy|apis\.data/.test(u.href))return r.fulfill({json:{response:{header:{resultCode:'00'},body:{items:'',totalCount:0}}},headers:{'access-control-allow-origin':'*'}});
  if(/pages\.dev$/.test(u.hostname))return r.fulfill({json:{ok:false},headers:{'access-control-allow-origin':'*'}});
  if(/elevation|arcgis/.test(u.hostname))return o.noTile&&/arcgis/.test(u.hostname)?r.abort():r.fulfill({body:Buffer.from(tile,'base64'),contentType:'image/png',headers:{'access-control-allow-origin':'*'}});
  return r.fulfill({body:'',contentType:/\.css|css2/.test(u.href)?'text/css':'text/javascript',headers:{'access-control-allow-origin':'*'}})});
 return{b,ctx,pg,err,log}}

const out=process.argv[2],R=[],ok=(n,c,g)=>R.push([!!c,n,c?'':JSON.stringify(g)]);
const A='경기도 양주시 광적면 효촌리 ',RAW='시험농협건\n경기도 양주시 광적면\n효촌리 510-1,2,\n510-1,2\n계획관리 전\n776평';
async function go(o){const x=await open(o),{pg}=x;
 await pg.addInitScript(()=>{window.__T=[];const f=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(t){window.__T.push(String(t));return f.apply(this,arguments)};window.print=()=>{window.__P=(window.__P||0)+1;window.__PG=document.querySelectorAll('#kPrint .kpg img').length}});
 await pg.goto('https://autooneclick.com/'+(o.p||'kakao')+'/'+(o.u?'?'+(o.p==='diag'?'addr':'q')+'='+encodeURIComponent(o.t):''),{waitUntil:'domcontentloaded'});await pg.waitForTimeout(300);
 if(!o.u)await pg.evaluate(t=>{const e=document.querySelector('#kAddr');e.focus();const d=new DataTransfer();d.setData('text/plain',t);if(e.dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}))){e.value=t;e.dispatchEvent(new Event('input',{bubbles:true}))}if(!document.querySelector('#kOut').children.length)document.querySelector('#kGo').click()},o.t);
 await pg.waitForTimeout(o.ms);x.prev=()=>pg.evaluate(()=>[...document.querySelectorAll('.svbar button')].filter(b=>/^미리보기$/.test(b.textContent)&&b.offsetParent)[0].click());
 x.ready=()=>pg.waitForFunction(()=>{const b=document.querySelector('#kPvPrint');return b&&!b.disabled},null,{timeout:40000});
 x.info=()=>pg.evaluate(()=>({info:document.querySelector('#kPvInfo').innerText.replace(/\n/g,' '),n:document.querySelectorAll('#kPvShot img').length,t:window.__T.join('\n'),warn:(document.querySelector('.pvwarn')||{}).innerText||''}));
 x.shots=async n=>{if(!out)return;const a=await pg.$$eval('#kPvShot img',L=>Promise.all(L.map(async i=>{const b=await(await fetch(i.src)).blob();return new Promise(k=>{const f=new FileReader;f.onload=()=>k(f.result);f.readAsDataURL(b)})})));a.forEach((d,i)=>fs.writeFileSync(path.join(out,n+'_'+(i+1)+'쪽.png'),Buffer.from(d.split(',')[1],'base64')))};
 return x}
const five=(t,lad)=>['① '+(lad||'토지대장'),'⑥ 토지이용계획','⑤ 위성 지도','지적도','위성'].filter(w=>!t.split('\n').includes(w));
/* 묶음 화면 맨 위 단추 셋 — 보이고, 전체 필지가 담긴 주소이고, 눌러서 /area/ 지도가 열리는지 */
async function top(x,w){
 const L=await x.pg.evaluate(()=>['#kmMap','#kmArea','#kmSlope'].map(q=>{const e=document.querySelector(q);return e&&e.offsetParent?[e.textContent,decodeURIComponent(e.getAttribute('href')),Math.round(e.getBoundingClientRect().height)]:['','',0]}));
 ok(w+' 지도·면적·경사도 단추',/지도 · 지적도 열기 \(2필지\)/.test(L[0][0])&&/면적 그리기/.test(L[1][0])&&/경사도/.test(L[2][0])&&L.every(v=>v[2]>=44)&&/^\/area\/\?q=.*-1, .*-2&from=kakao_map$/.test(L[0][1])&&/^\/slope\/\?q=.*-1&/.test(L[2][1]),L);
 const [n]=await Promise.all([x.ctx.waitForEvent('page'),x.pg.click('#kmMap')]);await n.waitForFunction(()=>window.__KTS_AREA&&__KTS_AREA().n===2,null,{timeout:20000});await n.waitForTimeout(300);
 const v=await n.evaluate(()=>{const r=document.querySelector('#mapMode').getBoundingClientRect(),a=[r.top>=0&&r.bottom<=innerHeight];document.querySelector('#mapMode [data-v=sat]').click();a.push(__KTS_AREA().view);document.querySelector('#mapMode [data-v=line]').click();a.push(__KTS_AREA().view,__KTS_AREA().n);return a});
 ok(w+' 지도 열기 → 2필지·지도가 바로 보임·위성↔지적도',v.join()==='true,sat,line,2',v);if(out){await n.waitForTimeout(2500);await n.screenshot({path:path.join(out,'지도열기_'+w+'.png')})}await n.close()}
const T={
 async 다필지(){const x=await go({t:RAW,ms:2500});const m=await x.pg.evaluate(()=>KTSK.multiSum());ok('원문 → 2필지',m.n===2&&m.fail===0&&m.items.map(i=>i.q.split(' ').pop()).join()==='510-1,510-2',m);
  await top(x,'1280');if(out)await x.pg.screenshot({path:path.join(out,'화면_1280_묶음.png')});
  await x.prev();await x.ready();let i=await x.info();ok('다필지 3쪽·서류 다섯',i.n===3&&!five(i.t).length,[i.info,five(i.t)]);await x.shots('다필지');
  ok('손님 화면 .hwpx 단추 없음',!await x.pg.evaluate(()=>{const b=document.querySelector('#kPvHwpx');return b&&b.offsetParent}));
  await x.pg.click('#kPvPrint');await x.pg.waitForFunction(()=>window.__P,null,{timeout:15000});ok('인쇄 3쪽 · 창 1번',await x.pg.evaluate(()=>window.__P===1&&window.__PG===3));
  await x.pg.waitForFunction(()=>!document.querySelector('#kPvPrint').disabled);
  await x.pg.evaluate(()=>{window.__T=[];document.querySelector('.kpk').open=true;document.querySelector('[data-doc=jijeok]').click()});await x.ready();i=await x.info();ok('지적도 해제 → 지도 0 · 나머지 그대로',!/위성|지적도\n/.test(i.t.replace(/자료 · .*/g,''))&&i.t.includes('① 토지대장')&&i.t.includes('⑥ 토지이용계획'),i.info);
  return x},
 async 다필지_바로누름(){const x=await go({t:RAW,ms:50,slow:500});await x.prev();const w=await x.info();ok('조회 중이면 기다린다',/조회 중/.test(w.info),w.info);await x.ready();const i=await x.info();ok('다필지 바로 눌러도 3쪽·서류 다섯',i.n===3&&!five(i.t).length&&!/빼고/.test(i.warn),[i.info,i.warn]);return x},
 async 먼저보기(){const x=await go({t:RAW,ms:50,slow:1500});await x.prev();await x.pg.waitForTimeout(200);await x.pg.click('#kPvShot .pvwarn button');await x.pg.waitForTimeout(900);const i=await x.info();ok('받은 것만 먼저 보기 → 바로 연다',/총 \d쪽|담을 내용/.test(i.info),i);await x.pg.click('#kPvX');await x.pg.waitForTimeout(2500);ok('닫으면 다시 열리지 않는다',!await x.pg.$('#kPrev'));return x},
 async 단일(){const x=await go({t:'경기도 가평군 조종면 신하리 162',ms:3000});ok('신하리 162 는 단일 화면',!await x.pg.$('#kmBox'));await x.prev();await x.ready();const i=await x.info();ok('단일 2쪽·서류 다섯(지도 안 열고)',i.n===2&&!five(i.t).length,[i.info,five(i.t)]);await x.shots('단일');return x},
 async 단일_바로누름(){const x=await go({t:'경기도 가평군 조종면 신하리 162',ms:20,slow:700});await x.prev();const w=await x.info();ok('단일 조회 중이면 기다린다',/조회 중/.test(w.info),w.info);await x.ready();const i=await x.info();ok('단일 바로 눌러도 2쪽·서류 다섯',i.n===2&&!five(i.t).length&&!/진단 결과/.test(i.info),i.info);return x},
 async 산_모바일(){const x=await go({t:A+'산12-1,2',ms:2500,w:390});ok('390 가로 넘침 0',await x.pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await top(x,'390');if(out)await x.pg.screenshot({path:path.join(out,'화면_390_묶음.png')});await x.prev();await x.ready();await x.pg.evaluate(()=>{window.__T=[];document.querySelector('[data-o=port]').click()});await x.pg.waitForTimeout(200);await x.ready();const i=await x.info();ok('산 번지 세로형 → 임야대장·서류 다섯',!five(i.t,'임야대장').length&&!i.t.split('\n').includes('① 토지대장'),[i.info,five(i.t,'임야대장')]);await x.shots('임야_세로');ok('390 미리보기 넘침 0',await x.pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(out)await x.pg.screenshot({path:path.join(out,'화면_390_미리보기.png')});return x},
 async 링크로받기(){const x=await go({t:RAW,ms:2500,u:1});const m=await x.pg.evaluate(()=>KTSK.multiSum());ok('줄바꿈 든 ?q= → 2필지',m&&m.n===2&&m.items.map(i=>i.q).join()===A+'510-1,'+A+'510-2',m);return x},
 async 링크로받기_diag(){const x=await go({t:RAW,ms:2500,u:1,p:'diag'});const t=await x.pg.evaluate(()=>[document.querySelector('#kAddr').value,(document.querySelector('#kmSum')||document.body).innerText.slice(0,300)]);ok('/diag/ 줄바꿈 든 ?addr= → 2필지',/총 2필지/.test(t[1])&&/광적면, 효촌리/.test(t[0]),t);return x},
 async 위성장애(){const x=await go({t:RAW,ms:2500,noTile:1});await x.prev();await x.ready();const i=await x.info();ok('위성이 없으면 지적도 한 장으로',i.t.split('\n').includes('⑤ 지적도')&&!i.t.split('\n').includes('⑤ 위성 지도'),i.info);return x},
};
await Promise.all(Object.entries(T).map(async([n,f])=>{try{const x=await f();const e=x.err.filter(s=>!(n==='위성장애'&&/ERR_FAILED/.test(s)));ok(n+' 페이지 오류 0',!e.length,e.slice(0,3));await x.b.close()}catch(e){ok(n+' 끝까지 돌았다',0,String(e).slice(0,300))}}));
let bad=0;for(const[c,t,g]of R){if(!c)bad++;console.log((c?'PASS ':'FAIL ')+t+(c?'':'  → '+g))}console.log((bad?'실패 '+bad:'모두 통과')+' / '+R.length);process.exit(bad?1:0);
