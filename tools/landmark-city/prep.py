import json,math,base64,numpy as np
from scipy.ndimage import gaussian_filter
O=json.load(open('raw.json'));b64=lambda a:base64.b64encode(a.tobytes()).decode()
d=np.array(O['dem'],float).reshape(161,161)
g=gaussian_filter(d,1.0);g2=gaussian_filter(d,3.0)
yy,xx=np.mgrid[0:161,0:161]*40-3200
# 산은 살리고 시내는 건물 때문에 튄 값을 눌러 준다
k=np.clip((g2-75)/50,0,1);dm=g*k+g2*(1-k)
r=np.hypot(xx,yy);t=np.clip((r-45)/120,0,1);t=t*t*(3-2*t);dm=np.minimum(dm*t+250*(1-t),262)
# 한강 쪽은 강 높이까지
dem=np.round(dm*8).astype('<i2')
def H(x,z):
    x=min(max((x+3200)/40,0),159.999);z=min(max((z+3200)/40,0),159.999);i,j=int(x),int(z);u,v=x-i,z-j;a,b,c,e=dm[j,i],dm[j,i+1],dm[j+1,i],dm[j+1,i+1]
    return a+(b-a)*u+(c-a)*v if u+v<1 else e+(c-e)*(1-u)+(b-e)*(1-v)
out={}
for n in('namsan','lotte'):
    B=[]
    for x,z,w,dd,a,h,us,fr in O[n]['B']:
        if n=='lotte' and (math.hypot(x-16,z-6)<3 or (w>400 and h<=4) or(h<=3 and max(w,dd)>120)):continue
        if n=='namsan' and math.hypot(x,z)<14:continue
        f=max(.3,min(1,fr/10));s=math.sqrt(f) if f<.62 else 1
        w*=s;dd*=s;a/=100
        if us==2 and h>=28 and min(w,dd)<26:ty=0
        elif h>=24:ty=1
        else:ty=2
        if ty==0 and w>dd:w,dd=dd,w;a+=math.pi/2
        while a>math.pi:a-=math.pi
        while a<-math.pi:a+=math.pi
        y=0
        if n=='namsan':
            c,q=math.cos(a),math.sin(a);y=min(H(x+u*w*c-v*dd*q,z+u*w*q+v*dd*c) for u in(-.5,.5) for v in(-.5,.5));y=max(y,H(x,z)-5)
        B.append([x*4,z*4,w*4,dd*4,h*8,a*10000,ty,y*8])
    B=np.round(np.array(B)).astype('<i2')
    # 길: 왕복이 겹친 것은 하나로
    seen={};R=[]
    for nm,t,rk,L in O[n]['R']:
        if t==2:continue
        for l in L:
            if len(l)<2:continue
            m=l[len(l)//2];e=tuple(sorted([(round(l[0][0]/12),round(l[0][1]/12)),(round(l[-1][0]/12),round(l[-1][1]/12))]));ky=(e,round(m[0]/25),round(m[1]/25)) if len(l)>2 else (e,)
            if ky in seen:R[seen[ky]][5]=1;continue
            seen[ky]=len(R);star=1 if any(q in nm for q in('소월로','소파로')) else 2 if '남산공원' in nm else 0
            wd=26 if nm.endswith('대로') or rk=='도시고속국도' else 9 if nm.endswith('길') else 15
            if star:wd=11 if star==1 else 7
            R.append([wd,t,star,l,nm,0])
    flat=[];
    for wd,t,star,l,nm,two in R:flat+=[len(l),wd,t,star,two]+[c for p in l for c in p]
    W=[(w[0],w[1],w[3]) for w in O[n]['W'] if w[0] in('한강','탄천','중랑천') and abs(w[2])>1e5]
    def th(P,k):
        o=[P[0]]
        for p in P[1:]:
            if math.hypot(p[0]-o[-1][0],p[1]-o[-1][1])>k:o.append(p)
        return o
    out[n]=dict(B=b64(B),R=b64(np.array(flat,'<i2')),W=[[a,i,th(p,28 if n=='lotte' else 45)] for a,i,p in W])
    print(n,len(B),len(R),[(a,i,len(p)) for a,i,p in out[n]['W']],sum(1 for r in R if r[5]))
out['namsan']['dem']=b64(dem)
lk=[l for l in O['lake'] if l[0].startswith('47')][0][1];out['lotte']['isle']=th(lk[1],6);
for n in('namsan','lotte'):json.dump(out[n],open(n+'.json','w'),ensure_ascii=False,separators=(',',':'));print(n,len(open(n+'.json').read()))
