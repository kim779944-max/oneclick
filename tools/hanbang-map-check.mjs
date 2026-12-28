// tools/hanbang-map-check.mjs — 한방발급 합본에 지도(위성·지적도)가 들어가는지 (684) · 다필지 번호순(685) · 다필지 3D 일조(686) · 2026-12-28
//   node tools/hanbang-map-check.mjs [그림 저장 폴더] [--part=map1|map2|order|3d]     외부 호출 0 — 지도·대장·타일은 모두 지어낸 값
import {createRequire} from 'module';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const {chromium}=createRequire(import.meta.url)('playwright'),ROOT=fileURLToPath(new URL('..',import.meta.url)),out=process.argv.slice(2).find(a=>a[0]!=='-'),PART=(process.argv.find(a=>/^--part=/.test(a))||'').slice(7);
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.css':'text/css','.json':'application/json','.png':'image/png'};
const D=.0005,L=['510-1','510-2','510-10','511','512','산 12-1'].map((no,i)=>({no,k:'효촌리 '+no.replace(' ',''),x:126.98+i*D,y:37.83,pnu:('4163033021'+(/산/.test(no)?2:1)+String(i+1).padStart(4,'0')).padEnd(19,'0')}));
L.push({no:'900',k:'효촌리 900',x:126.988,y:37.83,pnu:'4163033021109000000'});   /* 700m 떨어진 필지 */
const ft=v=>({properties:{pnu:v.pnu,jibun:v.no+' 전',jiga:'98200',gosi_year:'2026'},geometry:{type:'Polygon',coordinates:[[[v.x,v.y],[v.x+D*.96,v.y+.00005],[v.x+D*.9,v.y+.0006],[v.x+.00004,v.y+.00052],[v.x,v.y]]]}});
const cors={'access-control-allow-origin':'*'},R=[],ok=(n,c,g)=>R.push([!!c,n,g]);
const b=await chromium.launch();
const MIX=['산12-1','511','510-10','510-2','510-1'],WANT='510-1,510-2,510-10,511,산12-1';   /* 685 — 뒤섞어 넣으면 번호순으로 */
async function order(pg,p){
 await pg.goto('https://autooneclick.com/'+p+'/?'+(p==='diag'?'addr':'q')+'='+encodeURIComponent(MIX.map(x=>'경기도 양주시 광적면 효촌리 '+x).join(', ')),{waitUntil:'domcontentloaded'});
 const f=p==='area'?()=>{const a=[...document.querySelectorAll('.li .lin>b')].map(e=>e.textContent.replace(/\s/g,''));return a.length===5&&a.join()}:()=>{const m=window.KTSK&&KTSK.multiSum&&KTSK.multiSum();return m&&m.ok===5&&m.items.map(i=>i.q.split('효촌리 ')[1].replace(/\s/g,'')).join()};
 const v=await(await pg.waitForFunction(f,null,{timeout:40000})).jsonValue();ok(p+' 다필지 번호순',v===WANT,v);if(out)await pg.screenshot({path:path.join(out,'번호순_'+p+'.png'),fullPage:true})}
/* 686 — 묶음 → 3D: 단추가 보이고, 전체 필지가 한 화면에, 지형이 실제로 솟아 있는지 */
async function sun(pg,p,w,adds){
 const n=p+' '+w+' 3D '+adds.length+'필지';
 await pg.goto('https://autooneclick.com/'+p+'/?'+(p==='diag'?'addr':'q')+'='+encodeURIComponent(adds.map(x=>'경기도 양주시 광적면 효촌리 '+x).join(', ')),{waitUntil:'domcontentloaded'});
 const b3=pg.locator('[data-m=sun]');await pg.waitForFunction(k=>{const m=window.KTSK&&KTSK.multiSum&&KTSK.multiSum();return m&&m.ok===k},adds.length,{timeout:30000});await b3.waitFor();
 ok(n+' 단추',new RegExp(adds.length+'필지').test(await b3.innerText()),await b3.innerText());
 if(out)await pg.screenshot({path:path.join(out,'묶음_'+p+w+'.png')});
 await b3.click();const shot=async k=>{await pg.waitForFunction(()=>window.KTSDiag3D&&KTSDiag3D._dbg.ready,null,{timeout:40000});const d=await pg.evaluate(()=>{const d=KTSDiag3D._dbg;return{dem:d.demOk,sat:d.satOk,relief:d.relief,half:d.half,r:d.renders,t:document.querySelector('#k3dWrap .k3t b').textContent}});ok(k+' 입체 지형',d.dem&&d.sat&&d.relief>10&&d.r>0,d);if(out)await pg.screenshot({path:path.join(out,k.replace(/\W*3D\W*/,'_3D_')+'.png')});return d};
 const d=await shot(n);ok(n+' 반경·제목',(adds.includes('900')?d.half>=350:d.half===250)&&d.t.includes('외 '+(adds.length-1)+'필지'),d);
 await pg.evaluate(()=>document.querySelector('#k3dWrap [data-k=close]').click());
 if(p==='kakao'){await pg.click('#kmPick button:nth-child(3)');ok(n+' 고른 필지만',/효촌리/.test(await b3.innerText()),await b3.innerText());await pg.click('#kmPRooms [data-m=one]')}else await pg.evaluate(()=>document.querySelector('[data-m=one]').click());
 await pg.waitForSelector('#kSun3d',{state:'attached',timeout:20000});await pg.waitForTimeout(1500);await pg.evaluate(()=>{KTSDiag3D._dbg.ready=0;document.querySelector('#kSun3d').click()});await shot(p+' '+w+' 필지 진단 → 3D')}
async function run(p,w,mode,adds){
 const n=`${p} ${w}${mode?' '+mode:''}`,ctx=await b.newContext({viewport:{width:w,height:900}}),pg=await ctx.newPage(),err=[];
 pg.on('pageerror',e=>err.push(e.message));pg.on('console',m=>m.type()==='error'&&!/ERR_FAILED/.test(m.text())&&err.push(m.text().slice(0,200)));
 const tile=Buffer.from(await pg.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.fillStyle='#4d6b3f';g.fillRect(0,0,256,256);for(let i=0;i<60;i++){g.fillStyle=i%2?'#5d7c4a':'#3f5b35';g.fillRect((i*53)%256,(i*97)%256,30,22)}return c.toDataURL('image/png').split(',')[1]}),'base64');
 const dem=Buffer.from(await pg.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');for(let y=0;y<256;y++)for(let x=0;x<256;x++){g.fillStyle='rgb(128,'+Math.round(90+40*Math.sin(x/20)*Math.cos(y/20))+',0)';g.fillRect(x,y,1,1)}return c.toDataURL('image/png').split(',')[1]}),'base64');
 await ctx.route('**/*',async r=>{const u=new URL(r.request().url()),q=u.searchParams;
  if(u.hostname==='autooneclick.com'){let f=decodeURIComponent(u.pathname);if(f.endsWith('/'))f+='index.html';f=ROOT+f;return fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:mime[path.extname(f)]||'application/octet-stream'}):r.fulfill({status:404,body:''})}
  if(/wmts/.test(u.pathname)||/arcgis/.test(u.hostname))return mode==='위성장애'||(mode==='대체위성'&&/wmts/.test(u.pathname))?r.abort():r.fulfill({body:tile,contentType:'image/png',headers:cors});
  if(u.hostname==='api.vworld.kr'){let a={};const s=q.get('service');
   if(s==='address'){const v=L.find(v=>q.get('address').replace(/산\s+/,'산').endsWith(v.k));a={response:v&&q.get('type')==='parcel'?{status:'OK',refined:{text:q.get('address'),structure:{level4LC:v.pnu}},result:{point:{x:String(v.x+D*.4),y:String(v.y+.0002)}}}:{status:'NOT_FOUND'}}}
   else if(s==='data'){const g=q.get('geomFilter')||'',m=(g.match(/[\d.]+/g)||[]).map(Number);const F=q.get('data')!=='LP_PA_CBND_BUBUN'?[]:/^POINT/.test(g)?L.filter(v=>m[0]>=v.x&&m[0]<v.x+D):L;a={response:F.length?{status:'OK',result:{featureCollection:{features:F.map(ft)}}}:{status:'NOT_FOUND'}}}
   else{const W=(k,f)=>({[k]:{field:f,totalCount:String(f.length)}});a=/ladfrl/.test(u.pathname)?{ladfrlVOList:{ladfrlVOList:[{pnu:q.get('pnu'),lndcgrCodeNm:'전',lndpclAr:'1521'}]}}:/Charact/.test(u.pathname)?W('landCharacteristicss',[{stdrYear:'2026',pblntfPclnd:'98200',lndpclAr:'1521',roadSideCodeNm:'세로(가)'}]):/LandUse/.test(u.pathname)?W('landUses',[{cnflcAtNm:'포함',prposAreaDstrcCodeNm:'계획관리지역',prposAreaDstrcCode:'UQB300'}]):W('landMoves',[])}
   return r.fulfill({body:q.get('callback')+'('+JSON.stringify(a)+')',contentType:'text/javascript'})}
  if(/gov-proxy|apis\.data/.test(u.href))return r.fulfill({json:{response:{header:{resultCode:'00'},body:{items:'',totalCount:0}}},headers:cors});
  if(/elevation-tiles/.test(u.href))return r.fulfill({body:dem,contentType:'image/png',headers:cors});
  if(/html2canvas/.test(u.href))return r.continue();
  return r.fulfill({body:'',contentType:/css/.test(u.href)?'text/css':'text/javascript',headers:cors})});
 try{
  if(mode==='번호순'){await order(pg,p);ok(n+' 콘솔 오류 0',!err.length,err.slice(0,3));return void await ctx.close()}
  if(mode==='3d'){await sun(pg,p,w,adds);ok(n+' 콘솔 오류 0',!err.length,err.slice(0,3));return void await ctx.close()}
  await pg.addInitScript(()=>{window.print=()=>{window.__P=1}});
  await pg.goto('https://autooneclick.com/'+p,{waitUntil:'domcontentloaded'});await pg.waitForTimeout(400);
  await pg.evaluate(()=>document.querySelector('#hbOpen').click());
  for(const a of adds){await pg.fill('#hbAddr','경기도 양주시 광적면 효촌리 '+a);await pg.click('#hbGo');await pg.waitForFunction(()=>!document.querySelector('#hbGo').disabled);await pg.waitForTimeout(150)}
  await pg.waitForTimeout(800);
  const ink=await pg.evaluate(()=>{const c=document.querySelector('#hbMap'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,s=new Set;for(let i=0;i<d.length;i+=404)s.add(d[i]+','+d[i+1]+','+d[i+2]);return s.size});
  ok(n+' 담기 화면 지도가 그려진다',ink>5,ink);
  if(out){await pg.locator('#hbMap').scrollIntoViewIfNeeded();await pg.screenshot({path:path.join(out,'담기_'+n.replace(/\W+/g,'_')+(mode||'')+'.png')})}
  if(mode==='지도끔')await pg.uncheck('#hbF-map');
  /* 합본 원본에 끼운 그림이 실제로 열리는지: 미리보기가 만들어지기 전 fill 결과를 붙잡는다 */
  await pg.evaluate(()=>{const f=KTS_HBMAP.fill;KTS_HBMAP.fill=(b,m)=>{f(b,m);window.__B=b.cloneNode(true)}});
  await pg.click('#hbRun');await pg.waitForSelector('#hbPvShot img',{timeout:60000});await pg.waitForFunction(()=>!document.querySelector('#hbPvSave').disabled,null,{timeout:60000});
  const v=await pg.evaluate(async()=>{const I=[...window.__B.querySelectorAll('.hb-maps img')];let bad=0;for(const i of I){const m=new Image;m.src=i.src;await m.decode().catch(()=>bad++)}return{sat:I.filter(i=>i.alt==='위성').length,line:I.filter(i=>/지적도/.test(i.alt)).length,bad,all:/전체 위치/.test(window.__B.textContent),note:/지적도만/.test(window.__B.textContent),order:[...window.__B.querySelectorAll('.card h2')].map(h=>h.textContent),over:document.documentElement.scrollWidth-innerWidth}});
  const k=adds.length+(adds.length>1?1:0),e=mode==='지도끔'?[0,0]:[mode==='위성장애'?0:k,k];
  ok(n+' 합본에 위성·지적도',v.sat===e[0]&&v.line===e[1]&&!v.bad&&v.note===(mode==='위성장애')&&v.all===(adds.length>1&&mode!=='지도끔'),v);
  if(adds.length>1)ok(n+' 담은 필지 번호순',v.order.filter(t=>/^\d+\. /.test(t)).map(t=>t.match(/효촌리 ([^(]+) \(/)[1]).join()==='510-2,511',v.order);
  ok(n+' 가로 넘침 0',v.over<=0,v.over);
  if(out){const a=await pg.$$eval('#hbPvShot img',I=>Promise.all(I.map(async i=>{const b=await(await fetch(i.src)).blob();return new Promise(k=>{const f=new FileReader;f.onload=()=>k(f.result);f.readAsDataURL(b)})})));a.forEach((d,i)=>fs.writeFileSync(path.join(out,'합본_'+n.replace(/[^\w가-힣]+/g,'_')+'_'+(i+1)+'.png'),Buffer.from(d.split(',')[1],'base64')))}
  if(p!=='diag/'){await pg.click('#hbPvPdf');await pg.waitForFunction(()=>window.__P,null,{timeout:20000});await pg.emulateMedia({media:'print'});const h=await pg.$$eval('#kPrint .hb-maps img',I=>I.map(i=>Math.round(i.getBoundingClientRect().width/i.getBoundingClientRect().height*100)));if(mode!=='지도끔')ok(n+' 인쇄본 지도 비율 그대로',h.length&&h.every(x=>Math.abs(x-138)<4),h);if(out)await pg.pdf({path:path.join(out,'인쇄_'+n.replace(/[^\w가-힣]+/g,'_')+'.pdf'),preferCSSPageSize:true})}
 }catch(e){ok(n+' 끝까지 돌았다',0,String(e).slice(0,300))}
 ok(n+' 콘솔 오류 0',!err.length,err.slice(0,3));await ctx.close();
}
const two=['511','510-2'];
const J={map1:[['kakao/',1280,'',two],['kakao/',390,'',two],['kakao/',1280,'위성장애',two],['kakao/',1280,'지도끔',two]],
 map2:[['diag/',1280,'',two],['diag/',390,'대체위성',['512']],['',1280,'',two],['',390,'',['512']]],
 order:[['area',390,'번호순',[]],['kakao',1280,'번호순',[]],['diag',1280,'번호순',[]]],
 '3d':[['kakao',1280,'3d',two],['kakao',390,'3d',[...two,'900']],['diag',1280,'3d',[...two,'900']]]};
for(const k in J)if(!PART||PART===k)for(const a of J[k])await run(...a);
await b.close();let bad=0;for(const[c,t,g]of R){if(!c)bad++;console.log((c?'PASS ':'FAIL ')+t+(c?'':'  → '+JSON.stringify(g)))}console.log((bad?'실패 '+bad:'모두 통과')+' / '+R.length);process.exit(bad?1:0);
