/* 막대 — 다리 뼈대·창틀·안테나에 같이 쓴다 */
const beamGeo=new T.BoxGeometry(1,1,1);
function setBeams(I,list,cap){const n0=cap||list.length;
 const m4=new Float32Array(list.length*16),c=new Float32Array(list.length*3),o=new T.Matrix4(),q=new T.Quaternion(),X=V(),Y=V(),Z=V();
 list.forEach((b,i)=>{const[a,e,w,h,col,up]=b;X.subVectors(e,a);const L=X.length();X.divideScalar(L);Y.copy(up||V(0,1,0));if(Math.abs(X.dot(Y))>.98)Y.set(X.z,X.x,X.y);Z.crossVectors(X,Y).normalize();Y.crossVectors(Z,X);
  o.makeBasis(X.clone().multiplyScalar(L),Y.multiplyScalar(h),Z.multiplyScalar(w));o.setPosition((a.x+e.x)/2,(a.y+e.y)/2,(a.z+e.z)/2);o.toArray(m4,i*16);c.set(col,i*3)});
 if(!I.attributes.m0){for(let k=0;k<4;k++)I.setAttribute('m'+k,new T.InstancedBufferAttribute(new Float32Array(n0*4),4));I.setAttribute('aC',new T.InstancedBufferAttribute(new Float32Array(n0*3),3))}
 for(let k=0;k<4;k++){const t=I.attributes['m'+k];for(let i=0;i<list.length;i++)t.array.set(m4.subarray(i*16+k*4,i*16+k*4+4),i*4);t.needsUpdate=true}I.attributes.aC.array.set(c);I.attributes.aC.needsUpdate=true;I.instanceCount=list.length}
function beams(list,near,cap){const I=new T.InstancedBufferGeometry();I.index=beamGeo.index;I.attributes.position=beamGeo.attributes.position;I.attributes.normal=beamGeo.attributes.normal;setBeams(I,list,cap);
 const m=new T.Mesh(I,mat(`attribute vec4 m0,m1,m2,m3;attribute vec3 aC;varying vec3 w,c,n;void main(){mat4 k=mat4(m0,m1,m2,m3);vec4 p=k*vec4(position,1.);w=p.xyz;n=normalize(mat3(k)*(normal/vec3(dot(m0,m0),dot(m1,m1),dot(m2,m2))));c=aC;gl_Position=projectionMatrix*viewMatrix*p;}`,
 `varying vec3 w,c,n;void main(){float l=.42-.38*n.y+.2*n.x;${near===true?'l=.35+.5*max(-n.y,0.)+.25*abs(n.x);':''}vec3 cd=vec3(0);if(uD>0.){SH=shd(w,normalize(n));float mx=max(c.r,max(c.g,c.b));float mn=min(c.r,min(c.g,c.b));float sa=smoothstep(.42,.68,(mx-mn)/max(mx,.001));vec3 al=mx>1.?vec3(.55,.09,.07):mix(vec3(.36,.35,.33),c*(.27/max(mx,.03)),sa);${near===true?'al=vec3(.20,.135,.07);':near===2?'al=c*4.;':''}cd=lam(al,normalize(n));}gl_FragColor=out2(c*max(l,.08),cd,w);}`));m.frustumCulled=false;sc.add(m);return m}
