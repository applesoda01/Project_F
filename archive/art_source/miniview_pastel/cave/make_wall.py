import numpy as np
from PIL import Image
im=Image.open('/tmp/cave/wall/gpt_cave_wall.png').convert('RGB')
K=0.625; im=im.resize((round(im.width*K),round(im.height*K)),Image.LANCZOS)
a=np.asarray(im).astype(float)[:406]; H,W,_=a.shape; O=120
L_=a[:,W-O:W]; R_=a[:,0:O]
d=np.abs(L_-R_).sum(2); C=d.copy(); bk=np.zeros_like(d,dtype=int); d[:, :6]+=1e5; d[:,-6:]+=1e5; C=d.copy()
for y in range(1,H):
    for x in range(O):
        lo=max(0,x-1); hi=min(O,x+2); j=lo+int(np.argmin(C[y-1,lo:hi])); C[y,x]+=C[y-1,j]; bk[y,x]=j
path=np.zeros(H,int); path[-1]=int(np.argmin(C[-1]))
for y in range(H-1,0,-1): path[y-1]=bk[y,path[y]]
w=np.clip((np.arange(O)[None,:]-path[:,None])/3+0.5,0,1)[...,None]
T=a[:, :W-O].copy(); T[:, :O]=L_*(1-w)+R_*w
Image.fromarray(np.clip(T,0,255).astype('uint8')).save('/tmp/cave/wall/fwall.png'); print(T.shape)
t=Image.open('/tmp/cave/wall/fwall.png'); st=Image.new('RGB',(t.width*3,t.height)); [st.paste(t,(i*t.width,0)) for i in range(3)]; st.save('/tmp/cave/wall/세번_이음.png')
