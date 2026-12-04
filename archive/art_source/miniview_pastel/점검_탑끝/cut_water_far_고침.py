import numpy as np
from PIL import Image
from scipy import ndimage as ndi
src=np.asarray(Image.open('/home/claude/project_f/archive/art_source/miniview_pastel/water/먼곳_GPT_원본.png').convert('RGB')).astype(int)
r,g,b=src[...,0],src[...,1],src[...,2]
mag=((np.minimum(r,b)-g)>40)&(r>120)&(b>120)
al=np.where(mag,0,255).astype(np.uint8)
near=(al>0)&ndi.binary_dilation(al==0,iterations=3); tint=(np.minimum(r,b)-g)>5; al[near&tint]=0
rows=(al>0).sum(1); bands=[]; inb=False
for y,v in enumerate(rows):
    if v>20 and not inb: y0=y; inb=True
    if v<=20 and inb: bands.append((y0,y)); inb=False
cols=(al>0).sum(0); xs=np.where(cols>0)[0]; X0,X1=xs.min()+6,xs.max()-6
ext=[]
for y0_,y1_ in bands:
    while y0_>0 and (al[y0_-1]>0).sum()>0: y0_-=1
    ext.append((y0_,y1_))
bands=ext
print('bands',bands,'x',X0,X1)
K=0.876*1.3; TW=960; R=120; H=(250)+40
strips=[]
for y0,y1 in bands:
    y1-=3   # 아래 끝 테두리 빼기
    a=np.dstack([src[y0:y1,X0:X1].astype(np.uint8),al[y0:y1,X0:X1]])
    im=Image.fromarray(a,'RGBA'); im=im.resize((round(im.width*K),round(im.height*K)),Image.LANCZOS)
    s=np.zeros((H,im.width,4)); arr=np.asarray(im).astype(float); s[H-arr.shape[0]:]=arr
    # 아래 끝은 꽉 채움(바닥에 가려지는 곳)
    s[-6:,:,3]=255; s[-6:,:,:3]=s[-7:-6,:,:3]
    strips.append(s); print('strip',s.shape)
# 물가 선(흰 기슭 줄)을 띠마다 같은 높이로 맞춤 — 가장 높은 선에 맞추고 아래는 물을 되풀이해 채움
def waterline(a):
    rgb=a[...,:3]; br=rgb.mean(2); sat=rgb.max(2)-rgb.min(2)
    Hh=a.shape[0]; ys=[]
    for x in range(0,a.shape[1],3):
        col=(br[:,x]>215)&(sat[:,x]<40)&(a[:,x,3]>200)
        idx=np.where(col[Hh//3:])[0]
        if len(idx): ys.append(idx[-1]+Hh//3)
    return int(np.median(ys))
wls=[waterline(s_) for s_ in strips]; print('waterlines',wls); tgt=min(wls)
for k in range(len(strips)):
    d=wls[k]-tgt
    if d>0:
        a_=strips[k]; n_=np.zeros_like(a_); n_[:-d]=a_[d:]
        rep=a_[-(d+20):-20] if a_.shape[0]>d+20 else a_[-d:]
        n_[-d:]=rep[:d]; strips[k]=n_
print('after',[waterline(s_) for s_ in strips])
def busy(a):  # 윤곽이 낮은(골짜기) 곳 = 이음에 좋음
    top=np.array([np.argmax(a[:,x,3]>128) for x in range(a.shape[1])]).astype(float)
    return -ndi.uniform_filter1d(top,R)
b0=busy(strips[0]); c=int(np.argmin(b0[R:-R]))+R; P=strips[0][:,c-R:c+R]
tiles=[]
t=(0.5-0.5*np.cos(np.linspace(0,np.pi,R)))[None,:,None]
for k,a in enumerate(strips):
    best=[492, 228, 0][k]
    seg=a[:,best:best+TW].copy()
    def cutw(L_,R_):   # 왼쪽 L_에서 오른쪽 R_로 넘어가는 가장 덜 티 나는 세로 길(동적 계획) → R_의 몫
        d=np.abs(L_[...,:3]-R_[...,:3]).sum(2)+np.abs(L_[...,3]-R_[...,3])*2
        Hh,Ww=d.shape; d[:, :8]+=1e5; d[:, -8:]+=1e5
        C=d.copy(); bk=np.zeros_like(d,dtype=int)
        for y in range(1,Hh):
            for x in range(Ww):
                lo=max(0,x-1); hi=min(Ww,x+2); j=lo+int(np.argmin(C[y-1,lo:hi])); C[y,x]+=C[y-1,j]; bk[y,x]=j
        path=np.zeros(Hh,int); path[-1]=int(np.argmin(C[-1]))
        for y in range(Hh-1,0,-1): path[y-1]=bk[y,path[y]]
        xs=np.arange(Ww)[None,:]; w=np.clip((xs-path[:,None])/3.0+0.5,0,1)
        return w[...,None]
    wl=cutw(P[:,R:],seg[:,:R]); seg[:,:R]=P[:,R:]*(1-wl)+seg[:,:R]*wl
    wr=cutw(seg[:,-R:],P[:,:R]); seg[:,-R:]=seg[:,-R:]*(1-wr)+P[:,:R]*wr
    seg[...,3]=np.where(seg[...,3]>128,255,np.where(seg[...,3]>40,seg[...,3],0))  # 이음 구간의 반투명 덩이 없애기
    Image.fromarray(np.clip(seg,0,255).astype('uint8'),'RGBA').save(f'/tmp/recheck/water_far/f/t_{"abc"[k]}.png'); print(k,best)
