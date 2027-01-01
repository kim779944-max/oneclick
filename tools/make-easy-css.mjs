/* 772 — 면적그리기·경사도·4대 공부: 화면에서만 글씨를 키우는 덮개(shared/easy/*.css)를 만든다.
   원래 <style>의 font-size 규칙을 순서 그대로 옮겨 @media screen 안에 넣는다. 인쇄·서류(.paper)·지도 위 글씨는 제외.
   쓰는 법: node tools/make-easy-css.mjs  (세 페이지의 글씨 규칙을 바꾼 뒤 다시 실행) */
import fs from 'fs';
const SKIP=/\.paper|\.lbl3d|\.attr\b|\.tip3d|\.pf\b/;
const up=n=>n<10?12:n<11.5?12.5:n<12.5?13:n<13.5?13.5:n;
function blocks(s){const o=[];let i=0;while(i<s.length){const a=s.indexOf('{',i);if(a<0)break;let d=1,j=a+1;while(j<s.length&&d){if(s[j]==='{')d++;else if(s[j]==='}')d--;j++}o.push([s.slice(i,a).trim(),s.slice(a+1,j-1)]);i=j}return o}
function walk(s){let r='';for(const [h,b] of blocks(s)){
  if(h.startsWith('@media')){if(/print/.test(h))continue;const k=walk(b);if(k)r+=h+'{\n'+k+'}\n';continue}
  if(h.startsWith('@')||SKIP.test(h))continue;
  const m=b.match(/font-size:\s*([\d.]+)px\s*(!important)?/);if(m)r+=h.replace(/\s+/g,' ')+'{font-size:'+up(+m[1])+'px'+(m[2]||'')+'}\n'}return r}
const common=`
header .st,.ktsh-head .ktsh-st{padding:5px 10px;font-size:12px}
.ktsh-head .ktsh-btn{min-height:44px}
.setnav a{min-height:44px;line-height:1.2;text-align:center}
@media (min-width:600px){#app{max-width:min(760px,100%)}}
`;
fs.mkdirSync('shared/easy',{recursive:true});
for(const p of ['area','slope','gongbu']){
  const css=fs.readFileSync(p+'/index.html','utf8').match(/<style[^>]*>([\s\S]*?)<\/style>/)[1].replace(/\/\*[\s\S]*?\*\//g,'');
  const ex='shared/easy/'+p+'.extra.css', add=fs.existsSync(ex)?fs.readFileSync(ex,'utf8'):'';
  fs.writeFileSync('shared/easy/'+p+'.css','/* 자동으로 만든 파일 — tools/make-easy-css.mjs */\n@media screen{\n'+walk(css)+common+add+'}\n');
}
