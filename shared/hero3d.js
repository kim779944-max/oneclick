/* 736 (시야 2027-01-01) — 홈 첫 장면: 밤 도시 앞 필지 → 클릭 한 번 → 빛이 퍼지고 필지가 솟고 서류 5장이 펼쳐진다
   · 지어낸 풍경이다(실제 지번 아님). 안 보일 때·창을 내렸을 때는 멈추고, 움직임 줄이기 설정이면 펼쳐진 한 장면만 보인다 */
import * as T from '/shared/three.module.min.js';
/* 737 — 그림 네 가지. ?style=dawn|model|float (없으면 밤 도시) */
const STY = { night: 'night', dawn: 'dawn', model: 'model', float: 'float' }[new URLSearchParams(location.search).get('style')] || 'night', NIGHT = STY === 'night', DAWN = STY === 'dawn', MODEL = STY === 'model', FLOAT = STY === 'float';
const TH = { night: { bg: 0x0b1526, edge: [.17, .27, .42], tint: [[.075, .15, .19], [.06, .12, .2], [.09, .16, .17], [.07, .13, .24]], hk: 1, fog: [16, 34] },
  dawn: { bg: 0xf3c9a0, edge: [.93, .88, .68], tint: [[.42, .55, .24], [.55, .62, .27], [.74, .66, .3], [.34, .48, .25]], hk: 1, fog: [13, 30] },
  model: { bg: 0xe9edf2, edge: [.66, .71, .78], tint: [[.93, .945, .96], [.9, .92, .945], [.955, .965, .975], [.915, .93, .95]], hk: .25, fog: [15, 32] },
  float: { bg: 0x0a1230, edge: [.42, .62, .95], tint: [[.09, .2, .3], [.08, .17, .33], [.12, .24, .29], [.1, .19, .38]], hk: .3, fog: [60, 90] } }[STY];
const box = document.getElementById('hxHero'), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
let R; try { R = new T.WebGLRenderer({ antialias: true, powerPreference: 'low-power' }); } catch (e) { }
if (box && R) start();
function start() {
  const cv = R.domElement; cv.setAttribute('aria-hidden', 'true'); box.prepend(cv);
  const S = new T.Scene(), C = new T.PerspectiveCamera(36, 1, .1, 200); S.background = new T.Color(TH.bg); box.dataset.style = STY; if (DAWN || MODEL) box.classList.add('day');
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, U = { t: { value: 0 }, w: { value: -9 }, up: { value: 0 }, fogC: { value: new T.Color(TH.bg).convertLinearToSRGB() } };
  const hgt = (x, z) => TH.hk * hgt0(x, z), hgt0 = (x, z) => .5 * Math.sin(x * .42 + 1) * Math.cos(z * .36) + .22 * Math.sin(x * .9 + z * .7) + Math.max(0, Math.abs(x) - 5) * .16;

  /* ── 필지: 어긋난 격자. 면과 테두리를 한 덩어리로, 움직임은 셰이더가 ── */
  const N = 15, M = 13, G = []; for (let j = 0; j <= M; j++) { G[j] = []; for (let i = 0; i <= N; i++) { const x = (i - N / 2) * 1.75 + (rnd() - .5) * .95, z = (j - 8.2) * 1.6 + (rnd() - .5) * .85; G[j][i] = [x, z]; } }
  const SEL = { '7,7': 0, '6,7': 1, '8,7': 2, '7,8': 3, '6,8': 4, '8,8': 5, '7,6': 6, '9,7': 7 }, P = [], A = [], col = [];
  const tint = TH.tint, free = [];
  const tri = (a, b, c, m) => { [a, b, c].forEach((v) => { P.push(v[0], v[1], v[2]); A.push(m[0], m[1], m[2], m[3]); col.push(m[4][0], m[4][1], m[4][2]); }); };
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
    if (j === 4) continue;   /* 길 */
    const q = [G[j][i], G[j][i + 1], G[j + 1][i + 1], G[j + 1][i]], cx = q.reduce((s, v) => s + v[0], 0) / 4, cz = q.reduce((s, v) => s + v[1], 0) / 4, sel = SEL[i + ',' + j] !== undefined ? 1 : 0, c = tint[(rnd() * 4) | 0], d = Math.hypot(cx, cz); if (FLOAT && d > 6.1) continue; if (!sel) free.push([cx, cz, d]);
    const at = (v, k) => { const x = cx + (v[0] - cx) * k, z = cz + (v[1] - cz) * k; return [x, hgt(x, z), z]; }, o = q.map((v) => at(v, .955)), n = q.map((v) => at(v, .9)), mf = [d, sel, 0, 1, c], me = [d, sel, 1, 1, c], ms = [d, sel, .55, 0, c];
    tri(n[0], n[2], n[1], mf); tri(n[0], n[3], n[2], mf);
    for (let k = 0; k < 4; k++) { const l = (k + 1) % 4; tri(o[k], n[l], o[l], me); tri(o[k], n[k], n[l], me); if (sel) { const lo = (v) => [v[0], v[1] - .001, v[2]]; [[o[k], ms.with(3, 1)], [o[l], ms.with(3, 1)], [lo(o[l]), ms], [o[k], ms.with(3, 1)], [lo(o[l]), ms], [lo(o[k]), ms]].forEach(([v, m]) => { P.push(...v); A.push(m[0], m[1], m[2], m[3]); col.push(...c); }); } }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('a', new T.Float32BufferAttribute(A, 4)); g.setAttribute('c', new T.Float32BufferAttribute(col, 3));
  S.add(new T.Mesh(g, new T.ShaderMaterial({ uniforms: U, side: T.DoubleSide, vertexShader: `attribute vec4 a;attribute vec3 c;uniform float w,up;varying vec4 vA;varying vec3 vC;varying float vZ;
void main(){vec3 p=position;float r=a.y*up*a.w;p.y+=r*(.62+.12*sin(a.x*9.));p.y+=.16*exp(-pow((w-a.x)*1.5,2.))*a.w;vA=a;vC=c;vec4 m=modelViewMatrix*vec4(p,1.);vZ=-m.z;gl_Position=projectionMatrix*m;}`,
    fragmentShader: `uniform float w,up;uniform vec3 fogC;varying vec4 vA;varying vec3 vC;varying float vZ;
void main(){vec3 org=vec3(1.,.42,0.),gold=vec3(1.,.72,.36);float ring=exp(-pow((w-vA.x)*1.25,2.))*smoothstep(12.,2.,vA.x),lit=vA.y*up;
vec3 e=mix(vec3(${TH.edge}),org,clamp(ring+lit,0.,1.))+gold*(ring*.55+lit*.28);vec3 f=${DAWN || MODEL ? 'mix(vC,org+vec3(0.,.12,.1),clamp(ring*.75+lit*.86,0.,1.))' : 'vC+org*(ring*.5+lit*.34)'};vec3 k=mix(f,e,vA.z);k*=mix(1.,.35+.65*vA.w,step(.3,vA.z)*step(vA.z,.8));
gl_FragColor=vec4(mix(k,fogC,smoothstep(${TH.fog[0]}.,${TH.fog[1]}.,vZ)),1.);}` })));

  /* ── 새벽 들판 ── */
  const lam = (c, o) => new T.MeshLambertMaterial(Object.assign({ color: c, flatShading: true }, o));
  if (!NIGHT) { const sun = new T.DirectionalLight(DAWN ? 0xffd9a8 : 0xffffff, MODEL ? 2.3 : 2.6); sun.position.set(MODEL ? -7 : FLOAT ? -6 : 9, MODEL ? 12 : 8, MODEL ? 7 : FLOAT ? 6 : 5); S.add(sun, new T.HemisphereLight(DAWN ? 0xffe6c8 : MODEL ? 0xffffff : 0x9fc0ff, DAWN ? 0x7a7a4a : MODEL ? 0xc9d1dc : 0x1a2450, MODEL ? 1.75 : FLOAT ? 1.2 : 1.7));
    if (MODEL) { R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); const q = sun.shadow.camera; q.left = q.bottom = -16; q.right = q.top = 16; q.far = 40; sun.shadow.bias = -.002; const sh = new T.Mesh(g, new T.ShadowMaterial({ opacity: .2, depthWrite: false })); sh.position.y = .012; sh.receiveShadow = true; S.add(sh); } }
  const near = (x, z, r) => Object.keys(SEL).some((k) => { const [i, j] = k.split(',').map(Number), q = G[j][i], e = G[j + 1][i + 1]; return Math.hypot(x - (q[0] + e[0]) / 2, z - (q[1] + e[1]) / 2) < r; });
  const inst = (geo, mat, L, cast) => { const m = new T.InstancedMesh(geo, mat, L.length), o = new T.Object3D(), k = new T.Color(); L.forEach((v, i) => { o.position.set(v[0], v[1], v[2]); o.scale.set(v[3], v[4], v[5]); o.rotation.y = v[6] || 0; o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (v[7]) m.setColorAt(i, k.set(v[7])); }); m.castShadow = m.receiveShadow = !!cast; m.frustumCulled = false; S.add(m); return m; };
  if (DAWN) {
    const c = document.createElement('canvas'); c.width = 8; c.height = 256; const x = c.getContext('2d'), q = x.createLinearGradient(0, 0, 0, 256); [[0, '#5f86b8'], [.22, '#a9bccf'], [.42, '#f6d3a6'], [.56, '#ffb877'], [1, '#f3c9a0']].forEach((v) => q.addColorStop(v[0], v[1])); x.fillStyle = q; x.fillRect(0, 0, 8, 256); const m = new T.CanvasTexture(c); m.colorSpace = T.SRGBColorSpace; S.background = m;
    [[-34, 5.4, '#c79a8c', 3, 0], [-28, 3.9, '#9d7f86', 9, .5], [-22, 2.5, '#6d6b72', 5, 0]].forEach(([z, h, col, f, a]) => { const sp = new T.Shape(); sp.moveTo(-46, -4); for (let i = -46; i <= 46; i += 1) sp.lineTo(i, h * (.55 + .3 * Math.sin(i * .16 + f) + .17 * Math.sin(i * .41 + f * 2) + .07 * Math.sin(i * 1.3 + f)) + a); sp.lineTo(46, -4); const r0 = new T.Mesh(new T.ShapeGeometry(sp), new T.MeshBasicMaterial({ color: col })); r0.position.z = z; S.add(r0); });
    const tr = [], cr = [], hs = [], rf = []; free.forEach(([x, z, d]) => { if (d > 12 || near(x, z, 1.2)) return; const u = rnd(); if (u < .3) for (let k = 0; k < 3; k++) { const a = x + (rnd() - .5) * 1.1, b = z + (rnd() - .5) * 1, h = .5 + rnd() * .55; tr.push([a, hgt(a, b), b, .05, h * .5, .05, 0]); cr.push([a, hgt(a, b) + h * .75, b, h * .42, h * .55, h * .42, rnd() * 3, ['#3f6b35', '#557f3a', '#7d8f3c'][(rnd() * 3) | 0]]); } else if (u < .5) { const w = .55 + rnd() * .3, e = rnd() * 3; hs.push([x, hgt(x, z) - .05, z, w, .42, w * .8, e]); rf.push([x, hgt(x, z) + .36, z, w * .86, .32, w * .72, e + Math.PI / 4, ['#c4552d', '#2f4260', '#a8432a'][(rnd() * 3) | 0]]); } });
    inst(new T.CylinderGeometry(1, 1, 1, 5).translate(0, .5, 0), lam('#6b4a32'), tr); inst(new T.IcosahedronGeometry(1, 0), lam('#ffffff'), cr); inst(new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), lam('#fff6ea'), hs); inst(new T.ConeGeometry(.82, 1, 4).translate(0, .5, 0), lam('#ffffff'), rf);
  }
  if (MODEL) {   /* 하얀 종이 모형 */
    const b = [], t = []; free.forEach(([x, z, d]) => { if (near(x, z, 1.25) || rnd() < .22) return; const far = Math.min(1, Math.max(0, (-z - 3) / 9)), n = rnd() < .5 ? 1 : 2; for (let k = 0; k < n; k++) { const w = .5 + rnd() * .35, h = .3 + rnd() * .55 + far * far * (1 + rnd() * 3.4); b.push([x + (n > 1 ? (k - .5) * .72 : 0), hgt(x, z) - .03, z + (rnd() - .5) * .3, w, h, w * (.8 + rnd() * .4), (rnd() - .5) * .3]); } if (rnd() < .5) t.push([x + .55, hgt(x, z) + .2, z + .45, .17, .22, .17, 0]); });
    inst(new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), lam('#f7f9fb'), b, 1); inst(new T.IcosahedronGeometry(1, 1), lam('#d5dde6'), t, 1);
  }
  if (FLOAT) {   /* 떠 있는 섬: 아래는 깎인 바위 */
    const rk = new T.CylinderGeometry(6.35, .35, 5.6, 22, 6), q = rk.attributes.position; for (let i = 0; i < q.count; i++) { const y = (q.getY(i) + 2.8) / 5.6, x = q.getX(i), z = q.getZ(i), a = Math.atan2(z, x), r0 = Math.hypot(x, z), k = y > .99 ? 1 : (.84 + .22 * Math.sin(a * 5 + y * 9) * Math.cos(a * 3 - y * 6)) * (.72 + .3 * y); if (r0 > .01) { q.setX(i, x * k); q.setZ(i, z * k); } } rk.computeVertexNormals(); const m = new T.Mesh(rk, lam('#2a3a6a')); m.position.y = -3.12; S.add(m);
    const st = []; for (let i = 0; i < 16; i++) { const a = rnd() * 6.3, r0 = 5.5 + rnd() * 4; st.push([Math.cos(a) * r0, -1.8 - rnd() * 3.4, Math.sin(a) * r0, .12 + rnd() * .3, .14 + rnd() * .34, .12 + rnd() * .3, rnd() * 3]); } inst(new T.IcosahedronGeometry(1, 0), lam('#34488a'), st);
    const c = document.createElement('canvas'); c.width = 8; c.height = 256; const x = c.getContext('2d'), l = x.createLinearGradient(0, 0, 0, 256); [[0, '#0a1230'], [.5, '#1b2f6b'], [.8, '#3a4f9c'], [1, '#223a7a']].forEach((v) => l.addColorStop(v[0], v[1])); x.fillStyle = l; x.fillRect(0, 0, 8, 256); const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; S.background = tx;
    const mc = document.createElement('canvas'); mc.width = mc.height = 256; const y = mc.getContext('2d'), h = y.createRadialGradient(128, 128, 60, 128, 128, 128); h.addColorStop(0, 'rgba(255,214,160,.55)'); h.addColorStop(1, 'rgba(255,190,120,0)'); y.fillStyle = h; y.fillRect(0, 0, 256, 256); y.fillStyle = '#ffe9c9'; y.beginPath(); y.arc(128, 128, 66, 0, 7); y.fill(); y.fillStyle = 'rgba(226,190,146,.6)'; [[108, 108, 15], [150, 132, 21], [120, 156, 11], [152, 98, 8]].forEach((v) => { y.beginPath(); y.arc(v[0], v[1], v[2], 0, 7); y.fill(); }); const mo = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(mc), transparent: true, depthWrite: false })); mo.material.map.colorSpace = T.SRGBColorSpace; mo.scale.setScalar(15); mo.name = 'moon'; S.add(mo);
  }

  /* ── 뒤 도시: 창문 켜진 건물 ── */
  const NB = FLOAT ? 34 : 210, bg = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), new T.ShaderMaterial({ uniforms: U, vertexShader: `varying vec3 vP,vN;varying float vS;varying vec2 vD;void main(){vec4 b=instanceMatrix*vec4(position,1.);vP=b.xyz;vN=normal;vS=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9,78.2)))*43758.5);vD=vec2(length(instanceMatrix[0].xyz),position.y);gl_Position=projectionMatrix*modelViewMatrix*b;}`,
    fragmentShader: `uniform float t;varying vec3 vP,vN;varying float vS;varying vec2 vD;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
void main(){vec2 u=vec2(abs(vN.x)>.5?vP.z:vP.x,vP.y)*vec2(5.5,5.);vec2 c=floor(u),f=fract(u);float on=step(.52,h(c+vS*91.))*step(.16,f.x)*step(f.x,.84)*step(.24,f.y)*step(f.y,.74)*(1.-step(.5,vN.y));
vec3 b=mix(vec3(.05,.09,.16),vec3(.1,.16,.27),vD.y);vec3 l=mix(vec3(1.,.74,.4),vec3(.68,.82,1.),step(.72,h(c.yx+vS)));gl_FragColor=vec4(b+l*on*(.5+.5*h(c))*.95,1.);}` }), NB), mt = new T.Matrix4();
  for (let i = 0; i < NB; i++) { const x = (rnd() - .5) * 62, z = -15 - rnd() * 15, w = .9 + rnd() * 1.5, h = .8 + Math.pow(rnd(), 2.4) * 5.2 * (1 - Math.abs(x) / 52); mt.makeScale(w, h, .9 + rnd() * 1.3); mt.setPosition(x, -.6, z); bg.setMatrixAt(i, mt); }
  if (FLOAT) { const Q = free.filter((v) => !near(v[0], v[1], 1.3)); for (let i = 0; i < NB; i++) { const v = Q[i % Q.length], w = .32 + rnd() * .28; mt.makeScale(w, .35 + Math.pow(rnd(), 1.6) * 2.1, w); mt.setPosition(v[0] + (rnd() - .5) * .8, hgt(v[0], v[1]) - .05, v[1] + (rnd() - .5) * .7); bg.setMatrixAt(i, mt); } }
  if (NIGHT || FLOAT) S.add(bg);
  /* 금빛 탑 하나 — 지난번 63빌딩 야경의 분위기만 잇는다(실제 건물 재현 아님) */
  const tw = new T.Mesh(new T.CylinderGeometry(.5, 1.05, 9.4, 4, 26, true).rotateY(Math.PI / 4), new T.ShaderMaterial({ uniforms: U, vertexShader: `varying vec2 vU;varying vec3 vN;void main(){vU=uv;vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `uniform float t;varying vec2 vU;varying vec3 vN;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
void main(){vec2 u=vU*vec2(44.,60.),c=floor(u),f=fract(u);float on=step(.34,h(c))*step(.14,f.x)*step(.3,f.y);vec3 k=mix(vec3(.3,.17,.05),vec3(.62,.38,.12),vU.y)*(.65+.35*vN.x);k+=vec3(1.,.72,.34)*on*(.35+.5*h(c+3.));gl_FragColor=vec4(k,1.);}` })); tw.position.set(5.4, 4, -17); if (NIGHT) S.add(tw);

  /* ── 불빛 점: 별·길 위 차 ── */
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.25, 'rgba(255,255,255,.7)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
  const pts = (n, size, f) => { const p = new Float32Array(n * 3), c = new Float32Array(n * 3); for (let i = 0; i < n; i++) f(i, p, c); const q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(p, 3)); q.setAttribute('color', new T.BufferAttribute(c, 3)); const m = new T.Points(q, new T.PointsMaterial({ size, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })); m.frustumCulled = false; S.add(m); return m; };
  if (NIGHT || FLOAT) pts(130, .22, (i, p, c) => { p[i * 3] = (rnd() - .5) * 80; p[i * 3 + 1] = 9 + rnd() * 20; p[i * 3 + 2] = -38; const b = .25 + rnd() * .6; c.set([b * .8, b * .9, b], i * 3); });
  const NC = 46, cars = []; const roadZ = (x) => { const i = Math.max(0, Math.min(N - .001, x / 1.75 + N / 2)), k = i | 0, f = i - k; return (G[4][k][1] + (G[4][k + 1][1] - G[4][k][1]) * f + G[5][k][1] + (G[5][k + 1][1] - G[5][k][1]) * f) / 2; };
  const car = pts(NC, .3, (i, p, c) => { const s = i % 2 ? 1 : -1; cars.push([(rnd() - .5) * 26, NIGHT ? s : 0, 1.1 + rnd() * 1.1]); c.set(s > 0 ? [1, .86, .62] : [1, .22, .1], i * 3); }); car.visible = NIGHT;

  /* ── 클릭 빛줄기 ── */
  const beam = new T.Mesh(new T.PlaneGeometry(2.6, 11).translate(0, 5.5, 0), new T.ShaderMaterial({ uniforms: { k: { value: 0 } }, transparent: true, depthWrite: false, blending: DAWN || MODEL ? T.NormalBlending : T.AdditiveBlending, side: T.DoubleSide, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: DAWN || MODEL ? 'uniform float k;varying vec2 u;void main(){float a=exp(-pow((u.x-.5)*9.,2.))*.5+exp(-pow((u.x-.5)*40.,2.));gl_FragColor=vec4(1.,.42,0.,clamp(a*k*pow(1.-u.y,1.1)*smoothstep(0.,.03,u.y),0.,1.));}' : 'uniform float k;varying vec2 u;void main(){gl_FragColor=vec4((vec3(1.,.5,.14)*exp(-pow((u.x-.5)*9.,2.))*.55+vec3(1.,.85,.6)*exp(-pow((u.x-.5)*46.,2.)))*k*pow(1.-u.y,1.1)*smoothstep(0.,.03,u.y),1.);}' })); S.add(beam);

  /* ── 서류 다섯 장 ── */
  const NM = ['토지대장', '건축물대장', '토지이용계획', '지적도', '등기부'];
  const sheet = (nm, i) => { const c = document.createElement('canvas'); c.width = 384; c.height = 540; const x = c.getContext('2d'); x.fillStyle = '#fbfcfe'; x.fillRect(0, 0, 384, 540); x.fillStyle = '#0b1526'; x.fillRect(0, 0, 384, 92); x.fillStyle = '#ff6b00'; x.fillRect(0, 0, 16, 92); x.fillStyle = '#fff'; x.font = '900 ' + (nm.length > 5 ? 41 : 50) + 'px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif'; x.textBaseline = 'middle'; x.fillText(nm, 34, 49);
    x.strokeStyle = '#9fb0c8'; x.lineWidth = 3; if (i === 3) { x.strokeRect(30, 122, 324, 300); x.beginPath(); [[30, 210, 150, 180], [150, 180, 354, 230], [150, 180, 190, 422], [170, 300, 354, 320], [250, 205, 262, 310], [30, 330, 175, 340]].forEach((l) => { x.moveTo(l[0], l[1]); x.lineTo(l[2], l[3]); }); x.stroke(); x.fillStyle = 'rgba(255,107,0,.35)'; x.strokeStyle = '#ff6b00'; x.lineWidth = 6; x.beginPath(); x.moveTo(150, 180); x.lineTo(256, 206); x.lineTo(264, 308); x.lineTo(170, 300); x.closePath(); x.fill(); x.stroke(); }
    else { for (let r = 0; r < 8; r++) { x.strokeRect(30, 122 + r * 38, 324, 38); x.fillStyle = r ? '#c4cfde' : '#ffb27a'; x.fillRect(44, 135 + r * 38, 58 + ((r * 37 + i * 23) % 40), 12); x.fillRect(168, 135 + r * 38, 90 + ((r * 53 + i * 31) % 80), 12); } x.beginPath(); x.moveTo(150, 122); x.lineTo(150, 426); x.stroke(); }
    x.fillStyle = '#c4cfde'; x.fillRect(30, 452, 210, 12); x.fillRect(30, 478, 150, 12); const m = new T.CanvasTexture(c); m.colorSpace = T.SRGBColorSpace; m.anisotropy = 4; return m; };
  const soft = (() => { const c = document.createElement('canvas'); c.width = 93; c.height = 124; const x = c.getContext('2d'); x.shadowColor = 'rgba(11,21,38,.55)'; x.shadowBlur = 12; x.shadowOffsetX = 200; x.fillRect(-186, 13, 66, 97); return new T.CanvasTexture(c); })();
  const SH = NM.map((n, i) => { const m = new T.Mesh(new T.PlaneGeometry(1.5, 2.11), new T.MeshBasicMaterial({ map: sheet(n, i), transparent: true, side: T.DoubleSide, fog: false, depthTest: false })); m.renderOrder = 10 + i * 2; if (DAWN || MODEL) { const b = new T.Mesh(new T.PlaneGeometry(1.86, 2.47), new T.MeshBasicMaterial({ map: soft, transparent: true, depthTest: false })); b.position.set(.03, -.06, -.01); b.renderOrder = 9 + i * 2; m.add(b); } S.add(m); return m; });
  const from = [[-1.6, 1.4], [1.7, 1.2], [0, .2], [-1.4, .1], [2.9, .1]];

  /* ── 시간표 ── */
  const L = 9.5, ez = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, back = (x) => { x = Math.max(0, Math.min(1, x)) - 1; return 1 + 2.2 * x * x * x + 1.2 * x * x; };
  let W = 0, H = 0, t0 = 0, base = -.6, run = 0, seen = true, raf = 0, last = 0;
  const v = new T.Vector3(), f = new T.Vector3(), r = new T.Vector3(), up = new T.Vector3();
  function size() { const b = box.getBoundingClientRect(); if (!b.width || (b.width === W && b.height === H)) return; W = b.width; H = b.height; R.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); R.setSize(W, H, false); C.aspect = W / H; C.fov = W / H < 1.1 ? 44 : 34; C.updateProjectionMatrix(); }
  function frame(s) {
    size(); const k = ((s % L) + L) % L, wide = W / H > 1.1, o = Math.sin(s * .11) * .2; U.t.value = s; U.w.value = k < 1 ? -9 : (k - 1) * 6.5; U.up.value = back((k - 1.05) / .7) * (1 - ez((k - 8.2) / .9));
    if (k < 1.05) U.up.value = 0;
    beam.material.uniforms.k.value = ez((k - .55) / .4) * (1 - ez((k - 1.05) / .7)) * 1.5; beam.position.set(0, hgt(0, 0), 0); beam.rotation.y = FLOAT ? s * .09 : o;
    const an = FLOAT ? s * .09 : o, di = FLOAT ? (wide ? 17.5 : 18.5) : 12.5, ox = wide ? (FLOAT ? -4.4 : -2.6) : 0; C.position.set(Math.sin(an) * di, (FLOAT ? 6.4 : MODEL ? 8.2 : 4.7) + Math.sin(s * .17) * .2, Math.cos(an) * di); C.lookAt(ox * Math.cos(an), FLOAT ? (wide ? .2 : .5) : MODEL ? (wide ? .7 : 1.5) : wide ? 2.35 : 2.9, -ox * Math.sin(an)); C.updateMatrixWorld();
    C.getWorldDirection(f); r.setFromMatrixColumn(C.matrixWorld, 0); up.setFromMatrixColumn(C.matrixWorld, 1);
    const mn = S.getObjectByName('moon'); if (mn) mn.position.copy(C.position).addScaledVector(f, 46).addScaledVector(r, wide ? 15 : 6.5).addScaledVector(up, wide ? 7 : 8.6);
    SH.forEach((m, i) => { const a = back((k - 1.75 - i * .16) / .95), out = ez((k - 7.7 - i * .06) / .7), q = i - 2, D = 8.4, sc = wide ? .98 : .72; v.copy(C.position).addScaledVector(f, D).addScaledVector(r, q * 1.1 * sc + (wide ? 1.35 : 0)).addScaledVector(up, (wide ? .3 : .1) - Math.abs(q) * .08 + Math.sin(s * .9 + i) * .035 - out * 2.4);
      const g0 = from[i], y0 = hgt(g0[0], g0[1]) + .5; m.position.set(g0[0] + (v.x - g0[0]) * a, y0 + (v.y - y0) * a + Math.sin(Math.min(1, a) * Math.PI) * .7, g0[1] + (v.z - g0[1]) * a); m.quaternion.copy(C.quaternion); m.rotateZ(-q * .1 * a + (1 - a) * 1.2); m.rotateX((1 - a) * -1.3); m.rotateY(-q * .1 * a); m.scale.setScalar(sc * (.12 + .88 * a)); m.material.opacity = ez((k - 1.7 - i * .16) / .25) * (1 - out); m.visible = m.material.opacity > .01; if (m.children[0]) m.children[0].material.opacity = m.material.opacity; });
    const p = car.geometry.attributes.position; cars.forEach((c, i) => { let x = ((c[0] + c[1] * c[2] * s + 13) % 26 + 26) % 26 - 13; p.setXYZ(i, x, hgt(x, roadZ(x)) + .12, roadZ(x) + c[1] * .2); }); p.needsUpdate = true;
    R.render(S, C);
  }
  function loop(n) { raf = requestAnimationFrame(loop); if (n - last < 15) return; if (last) t0 += Math.min(.05, (n - last) / 1000); last = n; frame(t0 + base); }
  function go() { const on = seen && !document.hidden && !still; if (on && !raf) { last = 0; raf = requestAnimationFrame(loop); } if (!on && raf) { cancelAnimationFrame(raf); raf = 0; } }
  frame(still ? 5 : 0); box.classList.add('on');
  new IntersectionObserver((e) => { seen = e[0].isIntersecting; go(); }).observe(box); document.addEventListener('visibilitychange', go);
  addEventListener('resize', () => { if (!raf) frame(still ? 5 : t0 + base); }); cv.addEventListener('click', () => { t0 = -base + .5; if (still) frame(5); });
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; box.classList.remove('on'); });
  box.hero = frame; go();
}
