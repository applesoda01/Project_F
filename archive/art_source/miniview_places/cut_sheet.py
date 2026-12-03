import sys, os, numpy as np
from PIL import Image
from scipy import ndimage as ndi
src=sys.argv[1]; os.makedirs('out',exist_ok=True)
im=Image.open(src).convert('RGB'); a=np.asarray(im).astype(int); H,W,_=a.shape
r,g,b=a[...,0],a[...,1],a[...,2]
mag=(r>150)&(b>150)&(g<130)&((np.minimum(r,b)-g)>80)
fg=~mag
lab,n=ndi.label(fg)
objs=[]
for i,sl in enumerate(ndi.find_objects(lab),1):
    h=sl[0].stop-sl[0].start; w=sl[1].stop-sl[1].start
    if h*w<6000: continue
    objs.append((sl[0].start,sl[1].start,h,w,i))
objs.sort(key=lambda o:(o[0]>300,o[1]))
print(W,H,[(o[1],o[0],o[3],o[2]) for o in objs])
def small(arr,size):
    a=arr.astype(float); al=a[...,3:4]/255; pm=np.dstack([a[...,:3]*al,a[...,3:4]])
    rz=np.asarray(Image.fromarray(pm.astype('uint8'),'RGBA').resize(size,Image.BOX)).astype(float)
    al2=rz[...,3:4]/255; rgb=np.where(al2>0,rz[...,:3]/np.maximum(al2,1e-6),0)
    return np.dstack([np.clip(rgb,0,255),np.where(rz[...,3:4]>=128,255,0)]).astype('uint8')
def piece(o,inset=4,open3=False):
    y,x,h,w,i=o; y0,y1,x0,x1=y+inset,y+h-inset,x+inset,x+w-inset
    rgb=a[y0:y1,x0:x1].astype('uint8'); m=fg[y0:y1,x0:x1].copy()
    rr,gg,bb=rgb[...,0].astype(int),rgb[...,1].astype(int),rgb[...,2].astype(int)
    near=m&~ndi.binary_erosion(m,iterations=5); tint=(np.minimum(rr,bb)-gg)>18
    m&=~(near&tint)
    if open3: m=ndi.binary_opening(m,structure=np.ones((3,3)),iterations=1)   # 상자의 가는 선을 걷음
    return np.dstack([rgb,np.where(m,255,0)]).astype('uint8')
tiles=objs[:3]; fills=objs[3:6]; props=[]
for o in objs[6:]:
    y,x,h,w,i=o
    if w>400:   # 아치와 쓰러진 기둥의 상자가 한 선을 나눠 씀 → 그 선(x = 510)에서 가름
        cut=510-x; props.append((y,x,h,cut,i)); 
        sub=fg[y:y+h,510:x+w]; ys=np.where(sub.any(axis=1))[0]; props.append((y+ys.min(),510,ys.max()-ys.min()+1,x+w-510,i))
    else: props.append(o)
for k,o in enumerate(tiles):
    p=piece(o,4); Image.fromarray(small(p,(32,44)),'RGBA').save(f'out/ruins_{"abc"[k]}.png')
for k,o in enumerate(fills):
    p=piece(o,5); Image.fromarray(small(p,(32,32)),'RGBA').save(f'out/rfill_{k}.png')
names=['o_r_pillar','o_r_arch','o_r_column','o_r_head','o_r_urn','o_r_wall']
print('props',len(props))
# 밑줄(받침 띠의 윗선) — 모든 상자에서 같은 높이
tallest=max(props,key=lambda o:o[2]); S=136/(tallest[2]-8)
for k,o in enumerate(props):
    p=piece(o,4,True)
    if k==len(props)-1:   # 담 위의 제미나이 표시(밝은 별)를 둘레의 돌 빛으로 덮음
        rgb=p[...,:3].astype(int); br=rgb.sum(axis=2); m=p[...,3]>0
        hh,ww=br.shape; sub=(slice(int(hh*.35),int(hh*.75)),slice(int(ww*.35),int(ww*.75)))
        med=np.median(br[sub][m[sub]]); star=np.zeros_like(m); star[sub]=m[sub]&(br[sub]>med*1.22)
        star=ndi.binary_dilation(star,iterations=2)&m; print('star px',int(star.sum()))
        base=np.median(rgb[sub][m[sub]&~star[sub]],axis=0); 
        idx=ndi.distance_transform_edt(star,return_distances=False,return_indices=True)
        p[...,:3][star]=p[...,:3][idx[0][star],idx[1][star]]
    # 받침 띠: 아래에서 12px(게임 크기)만 남기고 자름 → 띠가 모두 바닥에 묻힘
    al=p[...,3]>0; rows=al.sum(axis=1); full=np.where(rows>=al.shape[1]*0.93)[0]
    band_top=full.min() if len(full) else al.shape[0]-1
    keep=int(round(12/S)); cut=min(al.shape[0],band_top+keep); p=p[:cut]
    ys,xs=np.where(p[...,3]>0); p=p[ys.min():,:]
    sz=(max(1,round(p.shape[1]*S)),max(1,round(p.shape[0]*S))); Image.fromarray(small(p,sz),'RGBA').save(f'out/{names[k]}.png'); print(names[k],sz,'band',al.shape[0]-band_top,'px')
