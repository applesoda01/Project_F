import sys, os, numpy as np, random
from PIL import Image
from scipy import ndimage as ndi
src=sys.argv[1]; os.makedirs('out',exist_ok=True)
a=np.asarray(Image.open(src).convert('RGB')).astype(int); H,W,_=a.shape
r,g,b=a[...,0],a[...,1],a[...,2]
mag=((np.minimum(r,b)-g)>45)&(r>120)&(b>120)      # 마젠타 + 등불의 분홍 빛무리
fg=~mag
def small(arr,size):
    x=arr.astype(float); al=x[...,3:4]/255; pm=np.dstack([x[...,:3]*al,x[...,3:4]])
    rz=np.asarray(Image.fromarray(pm.astype('uint8'),'RGBA').resize(size,Image.BOX)).astype(float)
    al2=rz[...,3:4]/255; rgb=np.where(al2>0,rz[...,:3]/np.maximum(al2,1e-6),0)
    return np.dstack([np.clip(rgb,0,255),np.where(rz[...,3:4]>=128,255,0)]).astype('uint8')
# ── 지형지물 여섯 ──
runs=[(21,165),(188,412),(434,594),(632,846),(868,996),(1016,1246)]
names=['o_c_stalag','o_c_mouth','o_c_crystal','o_c_boulder','o_c_lantern','o_c_rubble']
target=[124,104,72,58,64,50]     # 게임 크기의 높이(묻히는 12px 포함) — 틀의 비율을 따름
for (x0,x1),nm,th in zip(runs,names,target):
    y0,y1=30,296
    m=fg[y0:y1,x0:x1].copy(); rgb=a[y0:y1,x0:x1].astype('uint8')
    # 상자의 가는 선: 마젠타 위에 놓인 1 ~ 3px 선을 걷음(열림) — 그림 안쪽은 그대로
    core=ndi.binary_opening(m,structure=np.ones((5,5)))
    core=ndi.binary_dilation(core,iterations=3)&m
    lab,n=ndi.label(core); 
    if n>1:
        sizes=ndi.sum(core,lab,range(1,n+1)); keep=np.isin(lab,[i+1 for i,s in enumerate(sizes) if s>150]); core=keep
    m=core
    # 가장자리의 분홍 물듦을 걷음
    rr,gg,bb=rgb[...,0].astype(int),rgb[...,1].astype(int),rgb[...,2].astype(int)
    near=m&~ndi.binary_erosion(m,iterations=3); tint=(np.minimum(rr,bb)-gg)>14
    m&=~(near&tint)
    ys,xs=np.where(m); p=np.dstack([rgb,np.where(m,255,0)]).astype('uint8')[ys.min():ys.max()+1,xs.min():xs.max()+1]
    S=th/p.shape[0]; sz=(max(1,round(p.shape[1]*S)),th)
    Image.fromarray(small(p,sz),'RGBA').save(f'out/{nm}.png'); print(nm,sz,'src',p.shape[1],p.shape[0])
# ── 바닥 띠에서 위 타일 넷 ──
U=114/24; TW=round(32*U); sy0=495-round(8*U); sy1=495+round(36*U)      # 위 8줄(튀어나온 것) + 걷는 면 24 + 흙 12
xs0,xs1=26,842-TW-4
base_s=np.median(a[500:605,26:840].reshape(-1,3),axis=0); base_d=np.median(a[615:665,26:840].reshape(-1,3),axis=0)
def edge_cost(x):
    c=0
    for xx in (x,x+1,x+2,x+TW-3,x+TW-2,x+TW-1):
        c+=np.abs(a[497:606,xx]-base_s).sum(axis=1).mean()+0.5*np.abs(a[612:667,xx]-base_d).sum(axis=1).mean()
        c+=200*fg[sy0:493,xx].mean()            # 위로 튀어나온 것이 가장자리에 걸치면 안 됨
    return c
cost=np.array([edge_cost(x) for x in range(xs0,xs1)])
picks=[]
for _ in range(4):
    order=np.argsort(cost)
    for i in order:
        x=xs0+i
        if all(abs(x-p)>=TW+2 for p in picks): picks.append(x); break
picks.sort(); print('tile x',picks,'TW',TW,'cost',[round(float(cost[p-xs0]),1) for p in picks])
TL=[]
for k,x in enumerate(picks):
    rgb=a[sy0:sy1,x:x+TW].astype('uint8'); m=fg[sy0:sy1,x:x+TW].copy()
    m[:495-sy0]=ndi.binary_opening(m[:495-sy0],structure=np.ones((3,3)))     # 위쪽의 상자 선을 걷음
    p=np.dstack([rgb,np.where(m,255,0)]).astype('uint8'); t=small(p,(32,44))
    t[8:,:,3]=255                                                     # 9째 줄부터는 꽉 참
    TL.append(t)
# 좌우 끝 줄을 모든 타일의 평균 빛으로 반쯤 당김(어느 타일과도 이어지게)
edge=np.mean([np.concatenate([t[8:,0:1,:3],t[8:,31:32,:3]],axis=1).mean(axis=1) for t in TL],axis=0)
for k,t in enumerate(TL):
    for col in (0,31): t[8:,col,:3]=(0.5*t[8:,col,:3]+0.5*edge).astype('uint8')
    Image.fromarray(t,'RGBA').save(f'out/cave_{"abcd"[k]}.png')
# ── 채움 둘: 흙 층(98px)에서 — 위 21줄은 그대로 · 아래는 뒤집어 이음 ──
dy0,dy1=611,708; DH=dy1-dy0; rows=round(DH/U)
dcost=np.array([sum(np.abs(a[dy0:dy1,xx]-base_d).sum(axis=1).mean() for xx in (x,x+1,x+TW-2,x+TW-1)) for x in range(xs0,xs1)])
dp=[]
for i in np.argsort(dcost):
    x=xs0+i
    if all(abs(x-p)>=TW for p in dp): dp.append(x)
    if len(dp)==2: break
for k,x in enumerate(dp):
    p=np.dstack([a[dy0:dy1,x:x+TW].astype('uint8'),np.full((DH,TW),255,'uint8')]); s=small(p,(32,rows))
    full=np.concatenate([s,s[::-1]],axis=0)[:32]; Image.fromarray(full,'RGBA').save(f'out/cdirt_{"ab"[k]}.png')
print('fill x',dp,'rows',rows)
