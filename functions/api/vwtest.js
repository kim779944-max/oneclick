/* 029 0단계 임시 시험 — 우리 서버에서 브이월드·지형·실거래가 되는지 고정 주소로만 확인한다. 확인 뒤 삭제. */
const K = '0C4AD93D-75D2-447B-B533-C5ADDD4A5B2F', D = '0d89734b150bc7aa2fea54bfb25c64a1e5119fc2345dab1f047c39b84b810a3c';
const H = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0', Referer: 'https://autooneclick.com/', Accept: 'application/json' };
async function one(name, url, pick) {
  const t = Date.now();
  try {
    const r = await fetch(url, { headers: H, signal: AbortSignal.timeout(9000) });
    return { name, http: r.status, body: pick(new TextDecoder().decode(await r.arrayBuffer())), ms: Date.now() - t };
  } catch (e) { return { name, http: 0, body: String(e && e.name), ms: Date.now() - t }; }
}
const st = (x) => (x.match(/"status"\s*:\s*"(\w+)"/) || [])[1] || x.slice(0, 80);
export async function onRequestGet() {
  const out = [], q = encodeURIComponent('경기도 포천시 화현면 화현리 산 302-3');
  const A = '//api.vworld.kr/req/address?service=address&request=getcoord&version=2.0&crs=EPSG:4326&format=json&type=parcel&address=' + q + '&key=' + K;
  const P = '//api.vworld.kr/req/data?service=data&request=GetFeature&version=2.0&data=LP_PA_CBND_BUBUN&format=json&size=1&crs=EPSG:4326&domain=autooneclick.com&geomFilter=' + encodeURIComponent('POINT(127.2976455 37.9094303)') + '&key=' + K;
  for (let i = 1; i <= 3; i++) { out.push(await one('주소' + i, 'https:' + A, st)); out.push(await one('필지' + i, 'https:' + P, st)); }
  out.push(await one('필지(http)', 'http:' + P, st));
  out.push(await one('지형 타일', 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/15/27970/12671.png', (x) => x.length + '자'));
  out.push(await one('아파트 전월세', 'https://apis.data.go.kr/1613000/RTMSDataSvcAptRent/getRTMSDataSvcAptRent?LAWD_CD=11230&DEAL_YMD=202611&numOfRows=1&pageNo=1&_type=json&serviceKey=' + D, (x) => x.replace(/\s+/g, ' ').slice(0, 160)));
  return new Response(JSON.stringify(out, null, 1), { headers: { 'Content-Type': 'application/json;charset=UTF-8', 'Cache-Control': 'no-store' } });
}
