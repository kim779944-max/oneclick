/* 최근 조회 주소 — 면적 그리기(/area/)와 경사도(/slope/)가 함께 쓰는 목록
   · 주소를 조회하면 맨 앞으로, 같은 주소는 쌓지 않고 끌어올림, 최대 8개
   · 브라우저(localStorage)에 저장 — 새로고침·재방문·두 화면 사이에 그대로 남는다
   · 예시 주소는 넣지 않는다(비어 있으면 비어 있는 대로)
   쓰는 곳: KTSRecentAddr.list() / .add({q,t,lat,lon}) / .remove(q) / .clear() / .on(fn) / .short(s) */
(function(){
  'use strict';
  var KEY='kts_recent_addr_v1', MAX=8;

  function norm(s){ return String(s==null?'':s).replace(/\s+/g,' ').trim() }
  /* 650 — '서울특별시 …'와 '서울 …'은 같은 주소다: 시·도를 줄인 이름으로 맞춘 뒤 비교한다(PROV 는 아래 short() 와 같은 목록) */
  function keyOf(s){
    s=norm(s).replace(/^(서울|부산|대구|인천|대전|울산|세종)시(?=\s)/,'$1');   /* '광주시'는 경기도에도 있어 건드리지 않는다 */
    var m=PROV.exec(s+' ');
    if(m) s=m[1]+' '+s.slice(m[0].length);
    return s.replace(/[\s,·]+/g,'').toLowerCase();
  }
  function num(v){ if(v==null||v==='') return null; var n=+v; return isFinite(n)?n:null }

  function read(){
    var a;
    try{ a=JSON.parse(localStorage.getItem(KEY)||'[]') }catch(e){ a=[] }
    if(!Array.isArray(a)) return [];
    var out=[], seen={};
    for(var i=0;i<a.length && out.length<MAX;i++){
      var it=a[i]||{}, q=norm(it.q), k=keyOf(q);
      if(!q || seen[k]) continue;
      seen[k]=1;
      out.push({ q:q, t:norm(it.t)||q, lat:num(it.lat), lon:num(it.lon), at:+it.at||0 });
    }
    return out;
  }
  function fire(){
    try{ window.dispatchEvent(new CustomEvent('kts:recentaddr')) }catch(e){}
  }
  function write(list){
    try{ localStorage.setItem(KEY, JSON.stringify(list)) }catch(e){}
    fire();
    return list;
  }

  /* 긴 주소는 앞의 시·도를 떼어 칩에서 읽기 좋게 — 원문(q)은 그대로 보관한다 */
  var PROV=/^(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)(특별시|광역시|특별자치시|특별자치도|도)?\s+/;
  function short(s){
    s=norm(s);
    var m=s.replace(PROV,'');
    if(m.length>30) m=m.slice(0,29)+'…';
    return m||s;
  }

  window.KTSRecentAddr={
    MAX:MAX,
    list:read,
    short:short,
    add:function(item){
      var q=norm(item&&item.q);
      if(!q) return read();
      var k=keyOf(q), lat=num(item.lat), lon=num(item.lon), t=norm(item.t)||short(q);
      var old=null, a=read().filter(function(x){ if(keyOf(x.q)===k){ old=x; return false } return true });
      if(old){ /* 이번에 좌표가 없으면 지난번 좌표를 살린다 */ if(lat==null) lat=old.lat; if(lon==null) lon=old.lon }
      a.unshift({ q:q, t:t, lat:lat, lon:lon, at:Date.now() });
      return write(a.slice(0,MAX));
    },
    remove:function(q){
      var k=keyOf(q);
      return write(read().filter(function(x){ return keyOf(x.q)!==k }));
    },
    clear:function(){ return write([]) },
    on:function(fn){
      if(typeof fn!=='function') return;
      window.addEventListener('kts:recentaddr',function(){ try{ fn() }catch(e){} });
      window.addEventListener('storage',function(ev){ if(!ev||ev.key===KEY||ev.key==null){ try{ fn() }catch(e){} } });
    }
  };
})();
