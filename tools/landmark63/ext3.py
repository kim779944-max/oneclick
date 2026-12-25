import cv2,numpy as np,math,json,base64
S=.5082;CX,CY=673,504;MX=111320*math.cos(math.radians(37.519722));NA=(-2314,-1365)
ZS=.4736;NC=dict(K=(37.5290,126.9310),L=(37.5256,126.9280),M=(37.5256,126.9380),N=(37.5222,126.9240),O=(37.5222,126.9340),Q=(37.5188,126.9300),R=(37.5188,126.9400),T=(37.5154,126.9370),U=(37.5190,126.9215),V=(37.5238,126.9280),W=(37.5262,126.9325),X=(37.5200,126.9345))
def w2(k,x,y):
    la,lo=NC[k[0]];return ((lo-126.940278)*MX+(x+(960 if k[1]=='R' else 480 if k[1]=='C' else 0)-982)*ZS,-(la-37.519722)*111132+(y+110-541)*ZS)
C=dict(A=(37.5290,126.9190),B=(37.5262,126.9165),C=(37.5290,126.9235),D=(37.5305,126.9150),E=(37.5268,126.9205),F=(37.5313,126.9205),G=(37.5333,126.9150),H=(37.5310,126.9262),I=(37.5240,126.9185),J=(37.5282,126.9262))
def w(k,x,y):
    la,lo=C[k];return ((lo-126.940278)*MX+(x-CX)*S,-(la-37.519722)*111132+(y-CY)*S)
P=lambda s:[(tuple(map(float,q[1:].split(','))) if q[0]=='@' else w2(q[:2],*map(int,q[2:].split(','))) if q[1] in 'LR' else w(q[0],*map(int,q[1:].split(',')))) for q in s.split()]
poly=P('G28,650 G58,480 G130,420 G230,393 G600,418 G900,452 G1290,582 F640,262 F930,362 F1290,494 H520,518 H900,686 H1200,880 @-860,-1255 KR150,118 KR640,528 KR900,818 ML565,25 ML880,358 ML950,430 @-108,-560 @80,-298 @206,-92 @330,66 RR780,385 RR955,505 RR700,590 RR400,675 RR0,805 TR390,82 TR230,142 TR0,212 TL700,288 TL440,340 TL190,408 TL0,426 @-1540,300 UL880,798 UL480,592 UL300,492 UL60,252 UL0,165 I450,890 I270,640 I80,260 B235,500 B75,115 D200,850 D110,500 D60,230 D30,110')
roads=[(24,'B0,445 B110,365 A0,740 A395,440 A830,110 F655,550 F850,400 F905,325 F950,215'),(18,'G95,890 G50,700 G55,560 G110,460 G210,410 G400,418 G700,450 G960,490 G1290,595 F640,280 F930,380 F1290,505 H600,575 H860,690 H1130,860'),(18,'D45,115 D130,420 D200,660 B110,180 B255,520 B390,770 I110,415 I270,680 I390,880'),
(15,'A810,890 A1290,522 C880,215 C980,130'),(14,'I285,650 I930,130 E760,610 C560,890 C1080,440 C1290,295 H860,690'),(13,'A300,540 A500,800 E350,440 E590,745'),(13,'A385,480 A560,720 E430,419 E645,705'),(11,'C420,115 C830,640'),(11,'C470,115 C862,605'),
(8,'B515,115 B890,575 B1055,790'),(8,'A510,365 A885,840'),(8,'A610,285 A985,755'),(8,'A715,205 A1080,680'),(8,'A815,125 A1185,600'),(8,'C180,115 C505,520'),(8,'A580,700 A1115,275'),(9,'B890,570 B1080,420'),(7,'B275,525 B630,262'),(7,'H135,695 H380,505'),(7,'C770,470 C1075,240'),(8,'C905,225 C1080,440'),(42,'J1290,225 J840,600 J480,870 I1200,440 I760,780 I640,875 NL0,400'),
(18,'KL60,45 KL300,165 KL560,320 KL800,480 KL950,640 KR110,740 KR230,850 ML200,370 ML460,620 ML690,845 OR700,255 OR950,495'),(18,'OR950,495 @-20,-160 RR170,60 RR190,220 RR150,380 RR0,535 RL660,650 RL250,738 RL0,755 QR600,800 QR0,850 QL500,830 QL300,790 QL0,665 UR540,670 UR250,520 UR0,390 UL640,220 UL450,60 NL30,850'),
(30,'OR950,95 OR700,250 OR270,600 OR0,800 QR760,0 QR590,140 QR330,370 QR0,610 QL800,750 QL720,850'),
(13,'NL600,60 NL860,400 NR60,610 QL300,300 QL500,550 QL650,760'),(13,'NL700,60 NL850,240 NR0,440 NR100,560 NR300,800 QL360,300 QL540,530 QL680,740'),
(16,'LR830,190 LR430,480 LR110,740 NR480,240 NR310,350 NR0,600 NL740,770 UR270,0 UR0,220 UL860,310'),
(22,'LL600,140 LL760,330 LL940,560 OL10,20 OL180,210 OL380,460 OL550,690 OL680,850 QR560,180 QR750,440 QR940,680'),
(14,'ML430,625 ML200,850 OL960,30 OL600,290 OL370,470 OL0,770 QL720,0 QL340,290 QL0,550 UR550,660'),
(16,'RL950,10 RL610,270 RL60,690'),(9,'NR490,255 NR690,520 NR860,760'),(9,'NR950,315 NR670,520 NR300,800'),(9,'LL870,520 LL430,860 NR0,220'),(9,'NL340,250 NL480,440 NL740,770'),(9,'KL920,600 KL610,858'),(9,'LR0,10 LR430,480'),(9,'LR350,560 LR600,858 OL400,25 OL600,280'),(9,'NL480,450 NL0,800'),
(8,'QR10,60 QR310,390 QR600,790'),(8,'QR150,10 QR390,310'),(8,'QR455,285 QR820,755'),(8,'NR150,120 NR310,340'),(8,'NR340,0 NR470,200'),(8,'NR550,610 NR730,850 QL790,320'),(8,'NR430,710 NR560,870 QL680,410'),(8,'QL530,530 QL690,400 QL960,210')]
xs=[p[0] for p in poly];zs=[p[1] for p in poly];X0,X1,Z0,Z1=min(xs)-5,max(xs)+5,min(zs)-5,max(zs)+5
print('범위',X0,X1,Z0,Z1)
R=.5;W,H=int((X1-X0)/R),int((Z1-Z0)/R)
CL={1:(217,208,201),2:(205,235,176),3:(200,250,204),4:(173,209,158),5:(232,146,162),6:(252,214,164),7:(247,250,191),8:(255,255,255),9:(221,221,232),10:(170,211,223),11:(242,218,217),12:(136,224,190),13:(238,238,238),14:(242,239,233),15:(224,224,224),16:(255,255,229),17:(202,202,176),18:(223,246,192),19:(195,181,171)}
G=np.zeros((H,W),np.uint8);seen=np.zeros((H,W),np.uint8)
gx,gz=np.meshgrid(X0+np.arange(W)*R,Z0+np.arange(H)*R)
for k in ['UL','UR','TL','TR','KL','KR','LL','LR','ML','NL','NR','OL','OR','QL','QR','RL','RR','VC','WC','XC']+list('GHIJFECBAD'):
    NW=len(k)>1;im=cv2.imread(f'm{k}.jpg' if NW else f'map{k}.jpg').astype(int)[:,:,::-1];best=np.full(im.shape[:2],99);cl=np.zeros(im.shape[:2],np.uint8)
    for i,c in CL.items():
        d=np.abs(im-np.array(c)).max(2);t=d<best;best=np.where(t,d,best);cl=np.where(t,i,cl).astype(np.uint8)
    cl[best>8]=0;v=np.full(cl.shape,255,np.uint8)
    if NW:
        v[:4]=0;v[856:]=0
        if k[1]=='L':v[26:142,18:66]=0;v[802:,:70]=0
        elif k[1]=='R':v[20:254,715:]=0;v[815:,890:]=0
    else:v[:106]=0;v[901:]=0;v[122:340,1074:]=0;v[128:238,18:60]=0;v[845:,:68]=0;v[858:,1160 if k!='I' else 1225:]=0
    cl[v==0]=0
    SS=ZS if NW else S;x0,z0=w2(k,0,0) if NW else w(k,0,0);mx=((gx-x0)/SS).astype(np.float32);my=((gz-z0)/SS).astype(np.float32)
    a=cv2.remap(cl,mx,my,cv2.INTER_NEAREST,borderValue=0);b=cv2.remap(v,mx,my,cv2.INTER_NEAREST,borderValue=0)
    G=np.where((b>0)&((a>0)|(seen==0)),a,G).astype(np.uint8);seen=np.maximum(seen,b)
reg=np.zeros((H,W),np.uint8);cv2.fillPoly(reg,[np.array([[(p[0]-X0)/R,(p[1]-Z0)/R] for p in poly],np.int32)],1)
us=(seen==0);G[us&(gx>-1600)&(gz>200)]=3;G[us&(gx>-300)]=3
sp=np.array([[(x-X0)/R,(z-Z0)/R] for x,z in((-1560,280),(-1250,345),(-1000,385),(-740,428))],np.int32);tmp=np.zeros_like(G);cv2.polylines(tmp,[sp],False,1,int(18/R));G[(tmp>0)&us]=10
G[G==19]=1;print('안 보인 곳 %',100*((seen==0)&(reg>0)).sum()/reg.sum())
# 건물: 글자만 메우고 땅은 지킨다
known=(G>1).astype(np.uint8);known=cv2.morphologyEx(known,cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
b=((G==1)&(reg>0)).astype(np.uint8);b=cv2.morphologyEx(b,cv2.MORPH_OPEN,np.ones((2,2),np.uint8));bc=cv2.morphologyEx(b,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(27,27)));bc[known>0]=0;bc=cv2.morphologyEx(bc|b,cv2.MORPH_OPEN,np.ones((7,7),np.uint8))
# 돌린 판에서 네모로 나누기
th=math.radians(52.7);e2=np.array([math.cos(th),math.sin(th)]);e1=np.array([-e2[1],e2[0]])
U0,V0,WU,HV=-1750,-330,2700,3500
uu,vv=np.meshgrid(U0+np.arange(int(WU/R))*R,V0+np.arange(int(HV/R))*R);X=NA[0]+uu*e1[0]+vv*e2[0];Z=NA[1]+uu*e1[1]+vv*e2[1]
M=cv2.remap(bc,((X-X0)/R).astype(np.float32),((Z-Z0)/R).astype(np.float32),cv2.INTER_NEAREST,borderValue=0)
n,L,st,_=cv2.connectedComponentsWithStats(M,connectivity=4);out=[]
for i in range(1,n):
    if st[i,4]*R*R<45:continue
    x0,y0,ww,hh=st[i,:4];g=(L[y0:y0+hh,x0:x0+ww]==i).astype(np.uint8)
    c,_=cv2.findContours(g,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_SIMPLE);
    inv=1-g;nn,LL,ss,_=cv2.connectedComponentsWithStats(inv,connectivity=4)
    for j in range(1,nn):
        if ss[j,4]*R*R<30:g[LL==j]=1
    tot=g.sum();rs=[]
    for _ in range(9):
        q=g[::2,::2] if tot*R*R>150 else g;f=2 if tot*R*R>150 else 1;h=np.zeros(q.shape[1]+1,int);best=(0,)
        for r in range(q.shape[0]):
            h[:-1]=np.where(q[r]>0,h[:-1]+1,0);sk=[]
            for cc in range(len(h)):
                cur=h[cc];s0=cc
                while sk and sk[-1][1]>=cur:
                    s,hv=sk.pop();a=hv*(cc-s)
                    if a>best[0]:best=(a,s,cc,r-hv+1,r+1)
                    s0=s
                sk.append((s0,cur))
        if best[0]*f*f*R*R<max(28,.045*tot*R*R):break
        a,s,cc,r0,r1=best;g[r0*f:r1*f,s*f:cc*f]=0;xa,xb,ya,yb=x0+s*f,x0+cc*f,y0+r0*f,y0+r1*f
        if min(xb-xa,yb-ya)*R>=2.5:rs.append([round(U0+(xa+xb)/2*R,1),round(V0+(ya+yb)/2*R,1),round((xb-xa)*R,1),round((yb-ya)*R,1)])
    if rs:
        # 둘레 땅 종류
        q=rs[0];p=NA+e1*q[0]+e2*q[1];ix,iz=int((p[0]-X0)/R),int((p[1]-Z0)/R);rr=int((max(q[2],q[3])/2+14)/R);sub=G[max(0,iz-rr):iz+rr,max(0,ix-rr):ix+rr];cn=np.bincount(sub.ravel(),minlength=20);cn[[0,1,2,4,5,6,7,8,9,10,12,13,14]]=0;out.append(dict(a=round(tot*R*R),r=rs,k=int(cn.argmax())))
print('건물',len(out),'조각',sum(len(o['r']) for o in out))
# 땅 그림: 모르는 점은 가장 가까운 아는 땅으로
K=G.copy();K[K==1]=0
K=np.where(cv2.morphologyEx((K>0).astype(np.uint8),cv2.MORPH_OPEN,np.ones((2,2),np.uint8))>0,K,0)
_,lab=cv2.distanceTransformWithLabels((K==0).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
ids=np.zeros(lab.max()+1,np.uint8);ids[lab[K>0]]=K[K>0];F=ids[lab];F=cv2.medianBlur(F,5);F[cv2.dilate(bc,np.ones((5,5),np.uint8))>0]=11
r=np.isin(F,[2,3,4,17,18]).astype(np.uint8)*150;r[F==4]=255;r[F==12]=110
g=np.isin(F,[5,6,7,8,13]).astype(np.uint8)*255;bl=np.zeros_like(r);bl[F==9]=110;bl[F==10]=255
im=cv2.merge([bl,g,r]);tw,thh=int(W*R/1.5),int(H*R/1.5);im=cv2.resize(im,(tw,thh),interpolation=cv2.INTER_AREA);cv2.imwrite('yi.webp',im,[cv2.IMWRITE_WEBP_QUALITY,62]);cv2.imwrite('yi.png',im)
# 나무: 숲 자리만
wood=((F==4)&(reg>0)&(bc==0)).astype(np.uint8);wood=cv2.erode(wood,np.ones((5,5),np.uint8));rg=np.random.RandomState(5);tr=[];st_=int(9.5/R)
for y in range(0,H,st_):
    for x in range(0,W,st_):
        a,c=y+rg.randint(st_),x+rg.randint(st_)
        if a<H and c<W and wood[a,c]:tr.append([round(X0+c*R),round(Z0+a*R)])
pk=((F==3)&(reg>0)&(bc==0)).astype(np.uint8);pk=cv2.erode(pk,np.ones((9,9),np.uint8));s2=int(17/R)
for y in range(0,H,s2):
    for x in range(0,W,s2):
        a,c=y+rg.randint(s2),x+rg.randint(s2)
        if a<H and c<W and pk[a,c] and (Z0+a*R>-60 or X0+c*R>-300) and rg.rand()<.75:tr.append([round(X0+c*R),round(Z0+a*R)])
print('나무',len(tr))
json.dump(dict(box=[X0,X1,Z0,Z1],poly=[[round(a,1),round(b,1)] for a,b in poly],roads=[dict(w=a,p=[[round(x,1),round(z,1)] for x,z in P(s)]) for a,s in roads],b=out,t=tr,church=[round(v,1) for v in w('H',172,515)]),open('yi.json','w'),separators=(',',':'))
vis=cv2.resize(cv2.imread('yi.png'),(W//2,H//2));
for rd in roads:cv2.polylines(vis,[np.array([[(x-X0)/R/2,(z-Z0)/R/2] for x,z in P(rd[1])],np.int32)],False,(0,255,255),2)
for o in out:
    for u,v,a,bb in o['r']:
        q=[NA+np.array([0,0])+e1*(u+i*a/2)+e2*(v+j*bb/2) for i,j in((-1,-1),(1,-1),(1,1),(-1,1))];cv2.polylines(vis,[np.array([[(p[0]-X0)/R/2,(p[1]-Z0)/R/2] for p in q],np.int32)],True,(255,255,255),1)
cv2.polylines(vis,[np.array([[(p[0]-X0)/R/2,(p[1]-Z0)/R/2] for p in poly],np.int32)],True,(255,0,255),2);cv2.imwrite('yi.jpg',vis)
