import sys, os, numpy as np, random
from PIL import Image
from scipy import ndimage as ndi
src=sys.argv[1]; os.makedirs('out',exist_ok=True)
a=np.asarray(Image.open(src).convert('RGB')).astype(int); H,W,_=a.shape
r,g,b=a[...,0],a[...,1],a[...,2]
mag=(r>150)&(b>150)&(g<130)&((np.minimum(r,b)-g)>80); fg=~mag
lab,n=ndi.label(fg); boxes=[]
for i,sl in enumerate(ndi.find_objects(lab),1):
    h=sl[0].stop-sl[0].start; w=sl[1].stop-sl[1].start
    if h>300 and w>200: boxes.append((sl[0].start,sl[1].start,h,w))
boxes.sort(key=lambda o:o[1]); print(W,H,boxes)
def small(arr,size):
    x=arr.astype(float); al=x[...,3:4]/255; pm=np.dstack([x[...,:3]*al,x[...,3:4]])
    rz=np.asarray(Image.fromarray(pm.astype('uint8'),'RGBA').resize(size,Image.BOX)).astype(float)
    al2=rz[...,3:4]/255; rgb=np.where(al2>0,rz[...,:3]/np.maximum(al2,1e-6),0)
    return np.dstack([np.clip(rgb,0,255),np.where(rz[...,3:4]>=128,255,0)]).astype('uint8')
for k,(y,x,h,w) in enumerate(boxes):
    # 상자의 굵은 선: 가운데 세로줄에서 위 · 아래 선의 두께, 가운데 가로줄에서 좌우 선의 두께를 잼
    def dark(px): return px.sum()<200
    L=0
    while dark(a[y+h//2,x+L]): L+=1
    R=0
    while dark(a[y+h//2,x+w-1-R]): R+=1
    B=0
    while dark(a[y+h-1-B,x+w//2]): B+=1
    ix0,ix1=x+L+6,x+w-R-6
    frac=fg[y:y+h,ix0:ix1].mean(axis=1)
    t0=int(np.argmax(frac>0.9)); t1=t0
    while frac[t1]>0.9 and a[y+t1,ix0:ix1].sum(axis=1).mean()<250: t1+=1     # 위 선(어두운 줄)
    iy0=y+t1+1; iy1=y+h-B-2
    inner=fg[iy0:iy1,ix0:ix1]; rows=inner.mean(axis=1); body_top=int(np.argmax(rows>0.97))
    body=np.dstack([a[iy0+body_top:iy1,ix0:ix1],np.full((iy1-iy0-body_top,ix1-ix0),255)]).astype('uint8')
    out=np.zeros((44,32,4),'uint8'); out[8:]=small(body,(32,36))
    sy=36/body.shape[0]; sx=32/body.shape[1]
    # 위 띠의 작은 것(선에 닿지 않고 8줄 안에 드는 것)을 모래 위에 심음
    strip=inner[:body_top]; l2,n2=ndi.label(strip); planted=0
    for j,sl in enumerate(ndi.find_objects(l2),1):
        hh=sl[0].stop-sl[0].start; ww=sl[1].stop-sl[1].start
        if sl[0].start<=1 or sl[1].start<=1 or sl[1].stop>=strip.shape[1]-1: continue   # 선 · 가장자리에 닿음
        th=max(1,round(hh*sy)); tw=max(1,round(ww*sx))
        continue   # 위 띠의 것은 허공에 떠 있어 쓰지 않음
        m=(l2[sl]==j); rgb=a[iy0+sl[0].start:iy0+sl[0].stop, ix0+sl[1].start:ix0+sl[1].stop]
        p=small(np.dstack([rgb,np.where(m,255,0)]).astype('uint8'),(tw,th))
        px=min(31-tw,max(1,round(sl[1].start*sx))); 
        if px<2 or px+tw>30: continue                                                    # 좌우 끝은 비움
        reg=out[8-th:8,px:px+tw]; reg[p[...,3]>0]=p[p[...,3]>0]; planted+=1
    Image.fromarray(out,'RGBA').save(f'out/water_{"abcd"[k]}.png'); print('tile',k,'inner',ix1-ix0,iy1-iy0,'body_top',body_top,'planted',planted)
