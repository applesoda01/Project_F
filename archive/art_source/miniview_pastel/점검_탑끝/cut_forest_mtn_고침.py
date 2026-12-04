import numpy as np
from PIL import Image
from scipy import ndimage as ndi
src=np.asarray(Image.open('/home/claude/project_f/archive/art_source/miniview_pastel/forest/먼산_GPT_원본.png').convert('RGB')).astype(int)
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
K=1.44*1.6; TW=960; R=140; H=(round(164*1.6))+40
strips=[]
for y0,y1 in bands:
    y1-=4   # 아래 끝 테두리 빼기
    a=np.dstack([src[y0:y1,X0:X1].astype(np.uint8),al[y0:y1,X0:X1]])
    im=Image.fromarray(a,'RGBA'); im=im.resize((round(im.width*K),round(im.height*K)),Image.LANCZOS)
    s=np.zeros((H,im.width,4)); arr=np.asarray(im).astype(float); s[H-arr.shape[0]:]=arr
    # 아래 끝은 꽉 채움(바닥에 가려지는 곳)
    s[-6:,:,3]=255; s[-6:,:,:3]=s[-7:-6,:,:3]
    strips.append(s); print('strip',s.shape)
def busy(a):  # 윤곽이 낮은(골짜기) 곳 = 이음에 좋음
    top=np.array([np.argmax(a[:,x,3]>128) for x in range(a.shape[1])]).astype(float)
    return -ndi.uniform_filter1d(top,R)
b0=busy(strips[0]); c=int(np.argmin(b0[R:-R]))+R; P=strips[0][:,c-R:c+R]
tiles=[]
t=(0.5-0.5*np.cos(np.linspace(0,np.pi,R)))[None,:,None]
for k,a in enumerate(strips):
    best=[288, 556, 2208][k]
    seg=a[:,best:best+TW].copy()
    def fill(x):  # 투명한 곳의 색 = 그 세로줄의 맨 위 불투명 색
        y=x.copy(); top=np.argmax(x[...,3]>128,axis=0)
        for c in range(x.shape[1]): y[:top[c]+3,c,:3]=x[min(top[c]+6,x.shape[0]-1),c,:3]
        return y,top.astype(float)
    sf,ts=fill(seg); pf,tp=fill(P)
    out=sf.copy(); tt=t[0,:,0]; Hh=seg.shape[0]; yy=np.arange(Hh)[:,None]
    # 왼쪽: P 뒤쪽 절반 → seg
    cl=tp[R:]*(1-tt)+ts[:R]*tt; out[:,:R,:3]=pf[:,R:,:3]*(1-t)+sf[:,:R,:3]*t; out[:,:R,3]=np.clip(yy-cl[None,:]+0.5,0,1)*255
    cr=ts[-R:]*(1-tt)+tp[:R]*tt; out[:,-R:,:3]=sf[:,-R:,:3]*(1-t)+pf[:,:R,:3]*t; out[:,-R:,3]=np.clip(yy-cr[None,:]+0.5,0,1)*255
    seg=out
    Image.fromarray(np.clip(seg,0,255).astype('uint8'),'RGBA').save(f'/tmp/recheck/forest_mtn/f/t_{"abc"[k]}.png'); print(k,best)
