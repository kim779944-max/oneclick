/* =====================================================================
   KTS 원클릭 — 지번 묶음 파서 (059 · 2026-12-25)
   /area/ 일괄담기(640)의 bParse 계열을 한 글자도 바꾸지 않고 옮긴 공용 한 벌.
   쓰는 곳: /area/ · /kakao/ · /diag/
   KTS_JIBUN.parse(text, base) → { items:[{q, jb, pre, no, jm}], cut }
   ===================================================================== */
(function(w){
'use strict';
var BULK={owner:{}};   /* 방금 읽은 글의 지번별 소유자 칸 — /area/ 그룹 나누기만 쓴다 */
var BULK_MAX=60;
/* 지목 이름 — 사진·표에서 '지번 지목 면적' 순서를 알아보는 표지 */
var BULK_JIBOK={대:1,전:1,답:1,임:1,임야:1,구:1,잡:1,장:1,창:1,유:1,천:1,공:1,철:1,과:1,목:1,광:1,사:1,묘:1,체:1,원:1,
 대지:1,과수원:1,목장용지:1,광천지:1,염전:1,공장용지:1,학교용지:1,주차장:1,주유소용지:1,창고용지:1,도로:1,철도용지:1,
 제방:1,하천:1,구거:1,유지:1,양어장:1,수도용지:1,공원:1,체육용지:1,유원지:1,종교용지:1,사적지:1,묘지:1,잡종지:1};
/* 전각 숫자·여러 가지 붙임표·'162의9'를 다듬고, 1,234 같은 금액·면적은 지번으로 보지 않도록 가린다 */
function bNorm(s){
  s=String(s==null?'':s);
  s=s.replace(/[\uFF01-\uFF5E]/g,function(c){return String.fromCharCode(c.charCodeAt(0)-0xFEE0)});
  s=s.replace(/[\u2010-\u2015\u2212\u30FC\u3163]/g,'-');
  s=s.replace(/(\d)\s*의\s*(\d)/g,'$1-$2');
  s=s.replace(/(\d)\s*-\s*(\d)/g,'$1-$2');
  s=s.replace(/(\d),(\d{3})(?!\d)/g,'$1\u2007$2');
  return s;
}
/* 640 — 행정구역처럼 끝나지만 행정구역이 아닌 말(정확히 같은 낱말만) */
var BULK_NOT_AREA={};
('공시 도면 면적 전면 도로 시세 용도 매도 인도 별도 지도 속도 정도 선도 제도 한도 원도 구도 시도 지적도 임야도 평면도 배치도 위치도 안내도 조감도 전경도 시공도 공시가격 '
 +'특별시 광역시 자치구 행정구 매매시 계약시 잔금시 입주시 협의시 준공시 매입시 건축시 출입구 진입구 배수구 '
 +'계획관리 생산관리 보전관리 매매가 감정가 감정평가 공시지가 분양가 전세가 시가 평가 추가 거리 사거리 오거리 삼거리 운동 변동 공동 행정동 행정리 법정동 법정리')
 .split(' ').forEach(function(w){ BULK_NOT_AREA[w]=1 });
/* 실제 동·리 이름일 수도 있는 말 — 바로 앞에 읍·면·시·군·구가 붙어 있을 때만 동·리로 본다 */
var BULK_MAYBE={};
'관리 처리 정리 우리 자리 마무리 빨리 미리 멀리 분리 유리 금리 권리 수리 머리 소리 무리 대리 원리 자동 이동 활동 작동 가동 노동 부동 별동 본동 건물동 공장동 창고동'
 .split(' ').forEach(function(w){ BULK_MAYBE[w]=1 });
var BULK_DO=/^(경기|강원|충청[남북]|전라[남북]|경상[남북]|제주|(강원|전북|제주)특별자치)도$/;
function bNotArea(w){
  return !!BULK_NOT_AREA[w]||/^\d+[가-힣]?동$/.test(w)          /* 101동 */
    ||/(^|[^\d])가$/.test(w)                                    /* 법정동 '가'는 성수동2가·종로5가처럼 숫자가 앞에 온다 */
    ||(/^[가-힣]{2,5}도$/.test(w)&&!BULK_DO.test(w))||/(시|으|다|려)면$/.test(w);
}
/* 행정구역 단계: 1 도 · 2 시·군 · 3 구 · 4 읍·면 · 5 리·동·가 · 0 아님 */
function bLevel(w){
  if(!w||BULK_JIBOK[w]||bNotArea(w)) return 0;
  if(BULK_DO.test(w)) return 1;
  if(/(광역|특별|특별자치)시$/.test(w)) return 1.5;                /* 대구광역시 군위군 */
  if(/^[가-힣]{2,}(시|군)$/.test(w)) return 2;
  if(/^([가-힣]{2,}|[중동서남북])구$/.test(w)) return 3;
  if(/^([가-힣]{2,}|[동서남북내])(읍|면)$/.test(w)) return 4;
  if(/^[가-힣]{1,4}(리|동)$/.test(w)||/^[가-힣]{2,5}\d가$/.test(w)) return 5;
  return 0;
}
/* 앞 주소에서 시·군·구·읍·면까지만 남긴다 — '정산리'만 나와도 '강원도 원주시 부론면'을 이어받는다 */
function bUpper(ctx,lv){
  var a=String(ctx||'').split(' '), out=[];
  for(var i=0;i<a.length;i++){ if(!a[i]) continue; if((bLevel(a[i])||(/(리|동|가)$/.test(a[i])?5:0))>=lv) break; out.push(a[i]) }
  return out;
}
/* '지번 | 소유자'(또는 엑셀 탭) 줄에서 소유자 칸을 떼어 낸다. 표 머리글에 '소유'가 있으면 그 칸을 쓴다 */
function bCells(line,head){
  if(!/[|\t]/.test(line)) return {text:line,owner:''};
  var c=line.replace(/^\s*\|/,'').replace(/\|\s*$/,'').split(/[|\t]/).map(function(x){ return x.trim() }), i;
  if(!/\d/.test(line)){
    for(i=0;i<c.length;i++) if(/^(소유|성명|지분권자)/.test(c[i])){ head.i=i; head.n=c.length; return {text:'',owner:''} }
    return {text:line,owner:''};
  }
  if(head.n===c.length&&head.n>1){ var o=c.splice(head.i,1)[0]; return {text:c.join(' '),owner:o} }
  function data(x){                                   /* 지번·지목·면적 숫자가 든 칸 */
    if(!x||BULK_JIBOK[x]) return true;
    if(/^[\d.,\u2007\s]+(㎡|평|m2|원)?$/i.test(x)||/^(산\s*)?\d+(-\d+)?(\s|$)/.test(x)) return true;
    var p=bTok(x.split(/\s+/).pop()); return !!p&&(!p.pre||!!p.jm||/-/.test(p.no)||/리$/.test(p.pre));
  }
  var f=c.filter(function(x){ return x });
  if(f.length===2&&data(f[0])&&!data(f[1])) return {text:f[0],owner:f[1]};
  if(f.length>2) while(f.length>1&&!data(f[f.length-1])&&f.slice(0,-1).some(data)) f.pop();   /* 뒤에 붙은 비고·이름 칸은 읽지 않는다 */
  return {text:f.join(' '),owner:''};
}
/* 낱말 하나가 지번인지 — 앞머리는 동·리·읍·면·시·군·구·도로 끝나는 말만 인정한다 */
function bTok(tk){
  var m=String(tk||'').match(/^(.*?)(산\s?)?(\d{1,5}(?:-\d{1,5})?)$/);
  if(!m) return null;
  var pre=(m[1]||'').replace(/\s+$/,'').trim();
  if(pre&&(!/(리|동|가|읍|면|군|구|시|도)$/.test(pre)||bNotArea(pre))) return null;
  return {pre:pre,jm:m[2]?'산':'',no:m[3]};
}
/* 682 — 본번 이어받기: '510-1,2' · '510-1, 2, 3' · '산12-1,2' · '510-1·2·3' → 510-1, 510-2 …
   앞에 '-' 가 있는 지번 바로 뒤의 짧은 숫자만. 앞에 '-' 가 없는 '162, 163' · 새 동·리 · '산' · 큰 번호는 그대로 본번이다.
   줄은 넘지 않고, 면적·금액·층·호 앞 숫자는 건드리지 않는다. 두 번 돌려도 결과가 같다 */
var SUB_NO=/^[ \t]*(?:평|㎡|m2|m²|원|만|억|층|호|동|번(?!지)|필|세|가|%)(?![가-힣]*(?:시|군|구|도|읍|면|리)(?:\s|$))|^(?:[대천차개종년월일명인분면]|제곱|미터|[mMxX×*~+:\-]|\.\d)|^[ \t]*[-–—]\s*\d/;
var SUB_LIST=/^(?:[,·]\d{1,4})+(?:층|호|동|세)(?![가-힣]*(?:시|군|구|도|읍|면|리)(?:\s|$))/, SUB_MONEY=/^(?:,\d{3})+[ \t]*(?:평|㎡|m2|원|만|억)/;
function bSub(text){
  var s=String(text==null?'':text).replace(/(\d)[ \t]*\.[ \t]*[-–—][ \t]*(?=\d)/g,'$1, -')   /* 725 — 키패드 오타 '173-2.-3' → '173-2, -3' (소수점 '123.4'·'173-2.3'은 그대로) */
    .replace(/(\d)[ \t]*의[ \t]*(?=\d)/g,'$1-')
    /* 781 — 대표님 '162, -15' : 본번만 적고 뒤에 '-번호'를 이어 쓴 것 → 162, 162-15 */
    .replace(/(^|[^\d\-–—−.])(산[ \t]*)?([1-9]\d{0,4})((?:[ \t]*(?:번지)?[ \t]*[,，、·•ㆍ\/][ \t]*[-–—−][ \t]*\d{1,4}(?!\d))+)/g,function(_,a,s2,n,l){ return a+(s2||'')+n+l.replace(/[ \t]*(?:번지)?[ \t]*[,，、·•ㆍ\/][ \t]*[-–—−][ \t]*(\d{1,4})/g,function(q,k){ return ', '+(s2?'산':'')+n+'-'+k }) }), out='', at=0, m, head=/(^|[^\d\-–—.])(산[ \t]*)?([1-9]\d{0,4})[ \t]*[-–—][ \t]*(\d{1,4})(?!\d|[ \t]*[-–—]\s*\d|\.\d)/g;
  while((m=head.exec(s))){
    var pos=head.lastIndex, prev=+m[4], len=m[4].length, slash=null, add='', x, sep=/(?:[ \t]*번지)?[ \t]*([,，、·•ㆍ\/])[ \t]*(-?)[ \t]*(\d{1,4})(?!\d)/y;
    for(;;){
      sep.lastIndex=pos; x=sep.exec(s); if(!x) break;
      var sl=x[1]==='/', dash=x[2]==='-', v=+x[3], rest=s.slice(sep.lastIndex,sep.lastIndex+40);
      if((slash!==null&&slash!==sl)||(!sl&&/^\/\d/.test(rest))) break;                 /* '…, 50/5'(보증금/월세) */
      if(!v||x[3].charAt(0)==='0'||SUB_NO.test(rest)||SUB_LIST.test(rest)||SUB_MONEY.test(rest)) break;
      if(!/^(?:$|번지|[ \t\r\n,，、·•ㆍ\/;|()\[\].])/.test(rest)) break;
      if(dash&&/^[ \t]*[-–—]\s*\d/.test(rest)) break;                                /* '-232-233' 꼴은 읽지 않는다 */
      if(!dash&&!(Math.abs(v-prev)===1||v<=9||(v<=+m[3]&&x[3].length<=Math.max(2,len)))) break;          /* 큰 번호 = 새 본번 */
      /* 697 — '75-70,-232' : 쉼표 뒤 '-번호'는 본번을 이어받은 부번이다 → 75-232 (같은 본번의 다른 부번) */
      add+=', '+(m[2]?'산':'')+m[3]+'-'+v; slash=sl; prev=v; len=x[3].length; pos=sep.lastIndex;
    }
    if(!add) continue;
    out+=s.slice(at,head.lastIndex)+add; at=pos; head.lastIndex=pos;
    if((x=/^(?:[ \t]*번지)?(?:[ \t]*[,，、·•ㆍ\/][ \t]*|(?=[ \t\r\n]|$))/.exec(s.slice(pos)))){ at=pos+x[0].length; if(/[,，、·•ㆍ\/]/.test(x[0])) out+=', '; head.lastIndex=Math.max(pos,at-1) }   /* '2,123' 이 천 단위로 붙지 않게 띄운다 */
  }
  return out+s.slice(at);
}
function bParse(text,base){
  var lines=bNorm(bSub(text)).split(/\r?\n/);
  var out=[],seen={},zh=[],ctx=base?String(base).replace(/\s+/g,' ').trim():'';
  var head={i:-1,n:0}, adj=false;
  BULK.owner={};
  /* 동·리·읍·면 낱말은 다음 지번의 앞머리로 기억해 둔다 — 도→시·군→구→읍·면→리 순서로 이어질 때만(640) */
  function zone(w,lv){ while(zh.length&&bLevel(zh[zh.length-1])>=lv) zh.pop(); zh.push(w) }
  function place(w){ return (zh.length?zh:bUpper(ctx,/리$/.test(w)?5:4)).concat([w]).join(' ') }
  function word(w){
    w=String(w||'').replace(/\r/g,'').trim();
    var lv=bLevel(w), was=adj; adj=false;
    if(!lv) return;
    if(lv===4&&w.length===2&&!(zh.length&&was)) return;            /* '서면·남면'은 시·군 바로 뒤에서만 */
    if(lv<5){ zone(w,lv); adj=true; return }
    if(BULK_MAYBE[w]&&!was) return;
    ctx=place(w); zh=[];
  }
  for(var li=0;li<lines.length;li++){
    var cell=bCells(String(lines[li]||'').replace(/\r/g,' '),head);
    var line=cell.text.replace(/[\[\]{}()<>"'“”‘’*]/g,' ');
    adj=false;
    if(!line.trim()) continue;
    var toks=line.split(/[ \t\u00A0,;|·•ㆍ\/\\>→]+/), i, p;
    toks=toks.filter(function(t){return t});
    if(!toks.length) continue;
    /* 홀로 선 '산'은 바로 뒤 번지의 임야 표시 — '산 12-1'을 '산12-1'로 붙인다 */
    for(i=0;i<toks.length-1;i++) if(toks[i]==='산'&&/^\d/.test(toks[i+1])){ toks[i+1]='산'+toks[i+1]; toks.splice(i,1); i-- }
    var parsed=toks.map(bTok);
    var anyJ=parsed.some(function(x){return !!x});
    if(!anyJ){ for(i=0;i<toks.length;i++) word(toks[i]); continue }
    var allJ=parsed.every(function(x){return !!x});
    var hasStrong=parsed.some(function(x){return !!x&&(!!x.pre||!!x.jm||/-/.test(x.no))});
    /* 지번표 줄: '... 1624 도로 840'처럼 지목 앞에 선 숫자가 지번이다 (연번·면적은 걸러진다) */
    var jmokAt={},hasJmok=false;
    for(i=1;i<toks.length;i++) if(BULK_JIBOK[toks[i]]&&parsed[i-1]){ jmokAt[i-1]=1; hasJmok=true }
    for(i=0;i<toks.length;i++){
      p=parsed[i];
      if(!p){ word(toks[i]); continue }
      /* 담을지: 동·리가 붙었거나 · 줄이 지번만이거나 · '-'나 '산'이 붙은 번지 ·
         이런 게 하나도 없는 줄의 첫 낱말 (연번·면적 같은 옆 칸 숫자는 걸러진다) */
      var take=!!p.pre||!!p.jm||/-/.test(p.no)||!!jmokAt[i]||(hasJmok?false:(allJ||(!hasStrong&&i===0)));
      if(!take) continue;
      var pre=p.pre?(bLevel(p.pre)===5?place(p.pre):zh.concat([p.pre]).join(' ')):ctx;
      if(p.pre){ ctx=pre; zh=[] }
      var jb=(p.jm?'산 ':'')+p.no;
      var q=((pre?pre+' ':'')+jb).replace(/\s+/g,' ').trim();
      if(seen[q]) continue;
      seen[q]=1;
      if(cell.owner) BULK.owner[q]=cell.owner;
      out.push({q:q,jb:jb,pre:pre,no:p.no,jm:p.jm});
      if(out.length>=BULK_MAX) return {items:out,cut:true};
    }
  }
  return {items:out,cut:false};
}
/* 685 — 번호순: 동·리 → 일반 번지 → 산 번지 → 본번 → 부번(숫자 크기). 원본 목록은 그대로 두고 새 목록을 준다 */
function bSort(list){
  function key(x){ var q=String((x&&x.q)||'').trim(), m=q.match(/^(.*?)\s*(산\s*)?(\d+)(?:-(\d+))?(?:번지)?$/); return m?[m[1],m[2]?1:0,+m[3],+(m[4]||0)]:[q,2,0,0] }
  return (list||[]).map(function(x,i){ return {x:x,i:i,k:key(x)} }).sort(function(a,b){
    return a.k[0].localeCompare(b.k[0],'ko')||a.k[1]-b.k[1]||a.k[2]-b.k[2]||a.k[3]-b.k[3]||a.i-b.i }).map(function(o){ return o.x });
}
w.KTS_JIBUN={parse:bParse,sort:bSort,sub:bSub,norm:bNorm,tok:bTok,level:bLevel,upper:bUpper,JIBOK:BULK_JIBOK,MAX:BULK_MAX,owner:function(){ return BULK.owner }};
})(window);
