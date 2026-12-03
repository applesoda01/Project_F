import numpy as np
from PIL import Image
from scipy import ndimage as ndi
a=np.asarray(Image.open('/tmp/sky/gpt_sky.png').convert('RGB')).astype(float)
r=a[...,0]; med=np.median(r,axis=1,keepdims=True); cloud=(r-med)>12
cloud=ndi.binary_opening(cloud,iterations=1); big=ndi.binary_dilation(cloud,iterations=10)
H,W,_=a.shape
bgc=np.zeros((H,3))
for y in range(H):
    m=~big[y]; bgc[y]=np.median(a[y,m],axis=0) if m.sum()>50 else np.nan
ok=~np.isnan(bgc[:,0]); ys=np.arange(H)
for c in range(3): bgc[:,c]=np.interp(ys,ys[ok],bgc[ok,c])
bgc=ndi.uniform_filter1d(bgc,15,axis=0)
CW=2048; bg=np.repeat(bgc[:,None,:],CW,1); out=bg.copy()
lab,n=ndi.label(ndi.binary_dilation(cloud,iterations=8))
objs=[(i,sl) for i,sl in enumerate(ndi.find_objects(lab)) if not sl[1].stop>=W-2]
# 큰 구름부터, 본디 x를 CW에 맞춰 늘린 자리 가까이에 겹치지 않게
objs.sort(key=lambda o:-(o[1][1].stop-o[1][1].start)*(o[1][0].stop-o[1][0].start))
used=[]
for i,sl in objs:
    ys_,xs=sl; w=xs.stop-xs.start; want=round(xs.start*CW/W)+10
    for dx in sorted(range(-CW,CW,6),key=abs):
        x=want+dx
        if x<12 or x+w>CW-12: continue
        if all(x+w+20<=p or x>=q+20 or ys_.stop<=t or ys_.start>=b for p,q,t,b in used): break
    else: print('no room',w); continue
    used.append((x,x+w,ys_.start,ys_.stop))
    m=(lab[sl]==i+1).astype(float); m=ndi.gaussian_filter(m,3)[...,None]
    # 구름 칸의 하늘 색 차이를 지움: 원래 자리의 하늘 → 새 자리의 하늘(같은 줄이라 같음)
    out[ys_.start:ys_.stop,x:x+w]=out[ys_.start:ys_.stop,x:x+w]*(1-m)+a[sl]*m
print(len(used),'clouds')
Y0=164; Y1=Y0+round(236/0.625); TWd=round(CW*0.625)
crop=Image.fromarray(np.clip(out[Y0:Y1],0,255).astype('uint8')).resize((TWd,236),Image.LANCZOS)
crop.save('/tmp/sky/fsky.png'); print(crop.size)
t=Image.new('RGB',(TWd*2,236)); [t.paste(crop,(i*TWd,0)) for i in range(2)]; t.save('/tmp/sky/하늘_두번_이음.png')
