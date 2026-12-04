# 마을 돌길 → 숲 바닥(풀밭)으로 넘어가는 타일 — town_to_trail과 같은 법(덜 티 나는 세로 길)
import numpy as np
from PIL import Image
AP='/home/claude/project_f/prototype/assets/expedition_pastel/'
tw=np.asarray(Image.open(AP+'town_ground_a.webp').convert('RGBA')).astype(float)
fg=np.asarray(Image.open(AP+'forest_ground_b.webp').convert('RGBA')).astype(float)
H=202; f2=np.zeros((H,960,4)); f2[:fg.shape[0]]=fg; f2[fg.shape[0]:]=fg[-1:]
def cutw(L_,R_):
    d=np.abs(L_[...,:3]*L_[...,3:]/255-R_[...,:3]*R_[...,3:]/255).sum(2)+np.abs(L_[...,3]-R_[...,3])*2
    Hh,Ww=d.shape; d[:, :8]+=1e5; d[:, -8:]+=1e5
    C=d.copy(); bk=np.zeros_like(d,dtype=int)
    for y in range(1,Hh):
        for x in range(Ww):
            lo=max(0,x-1); hi=min(Ww,x+2); j=lo+int(np.argmin(C[y-1,lo:hi])); C[y,x]+=C[y-1,j]; bk[y,x]=j
    path=np.zeros(Hh,int); path[-1]=int(np.argmin(C[-1]))
    for y in range(Hh-1,0,-1): path[y-1]=bk[y,path[y]]
    xs=np.arange(Ww)[None,:]; return np.clip((xs-path[:,None])/3.0+0.5,0,1)[...,None], path
X0,X1=400,560
w,path=cutw(tw[:,X0:X1],f2[:,X0:X1]); print('seam x',X0+path.min(),X0+path.max())
out=tw.copy(); out[:,X1:]=f2[:,X1:]
pl=tw[:,X0:X1].copy(); pr=f2[:,X0:X1].copy()
a=pl[...,3:]*(1-w)+pr[...,3:]*w
rgb=(pl[...,:3]*pl[...,3:]*(1-w)+pr[...,:3]*pr[...,3:]*w)/np.maximum(a,1e-6)
out[:,X0:X1,:3]=rgb; out[:,X0:X1,3:]=a
Image.fromarray(np.clip(out,0,255).astype('uint8'),'RGBA').save('/tmp/q12/town_to_grass.png')
