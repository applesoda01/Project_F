import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as ndi
src=np.asarray(Image.open('gpt.png').convert('RGB')).astype(int)
def key(a):
    r,g,b=a[...,0],a[...,1],a[...,2]
    mag=((np.minimum(r,b)-g)>40)&(r>120)&(b>120)
    al=np.where(mag,0,255).astype(np.uint8)
    near=(al>0)&ndi.binary_dilation(al==0,iterations=3); tint=(np.minimum(r,b)-g)>5; al[near&tint]=0
    return np.dstack([a.astype(np.uint8),al])
S=2; SOIL=53*S; TUFT=34*S; TW=480*S; R=110
strips=[]
for surf,bot in ((130,251),(376,500),(625,752)):
    bot-=4  # 아래 끝의 분홍 줄 빼기
    up=round(TUFT*(bot-surf)/SOIL)
    im=Image.fromarray(key(src[surf-up:bot+1,22:1513]),'RGBA').resize((round(1491*SOIL/(bot-surf)),TUFT+SOIL),Image.LANCZOS)
    strips.append(np.asarray(im).astype(float))
def busy(a):
    g=a[...,:3].mean(2); gx=np.abs(np.diff(g,axis=1,prepend=g[:,:1])); gy=np.abs(np.diff(g,axis=0,prepend=g[:1]))
    e=(gx+gy)*(a[...,3]/255); col=e[TUFT-10:].mean(0)   # 풀 아래 흙 쪽 복잡도
    return ndi.uniform_filter1d(col,R)
# 공통 이음 조각 P: 첫 띠에서 가장 조용한 곳 2R
b0=busy(strips[0]); c=np.argmin(b0[R:-R]) + R; P=strips[0][:,c-R:c+R]
tiles=[]
for k,a in enumerate(strips):
    b=busy(a); best=None
    for x0 in range(0,a.shape[1]-TW, 4):
        pass
        s=b[min(x0+R//2,len(b)-1)]+b[min(x0+TW-R//2,len(b)-1)]
        if best is None or s<best[0]: best=(s,x0)
    x0=best[1]; seg=a[:,x0:x0+TW].copy()
    t=(0.5-0.5*np.cos(np.linspace(0,np.pi,R)))[None,:,None]
    seg[:,:R]=P[:,R:]*(1-t)+seg[:,:R]*t
    seg[:,-R:]=seg[:,-R:]*(1-t)+P[:,:R]*t
    tiles.append(Image.fromarray(np.clip(seg,0,255).astype('uint8'),'RGBA')); print(k,x0)
for k,t in enumerate(tiles): t.save(f'out/fground_{"abc"[k]}.png')
order='ABCACB'; H_=TUFT+SOIL; strip=Image.new('RGBA',(TW*len(order),H_))
for i,ch in enumerate(order): strip.alpha_composite(tiles['ABC'.index(ch)],(i*TW,0))
bg=Image.new('RGBA',strip.size,(205,228,240,255)); bg.alpha_composite(strip); bg=bg.convert('RGB'); bg.save('이음매_시험2.png')
z=Image.new('RGB',(5*270,H_*2),(18,18,22))
for j,i in enumerate((1,2,3,4,5)):
    z.paste(bg.crop((i*TW-65,0,i*TW+65,H_)).resize((260,H_*2),Image.NEAREST),(j*270,0))
z.save('이음매_확대2.png')
# 이음 구간 위의 비친 풀잎 없애기: 풀 윗선 위쪽 덩어리 중 이음 구간에 닿는 것은 통째로 지움
fixed=[]
for k,t in enumerate(tiles):
    a=np.asarray(t).copy(); al=a[...,3]
    top=np.array([np.argmax(al[:,x]>200) for x in range(TW)]); line=int(np.percentile(top,30))
    above=al[:line-2]>2; lab,n=ndi.label(above)
    kill=np.zeros_like(above)
    for i in range(1,n+1):
        m=lab==i; xs=np.where(m.any(0))[0]
        if xs.min()<R+4 or xs.max()>TW-R-4: kill|=m
    kill=ndi.binary_dilation(kill,iterations=2)
    al[:line-2][kill]=0; al[:line-2,:R+4]=0; al[:line-2,TW-R-4:]=0; a[...,3]=al
    print(k,'line',line,'removed',int(kill.sum()))
    im=Image.fromarray(a,'RGBA'); im.save(f'out/fground_{"abc"[k]}.png'); fixed.append(im)
strip=Image.new('RGBA',(TW*len(order),H_))
for i,ch in enumerate(order): strip.alpha_composite(fixed['ABC'.index(ch)],(i*TW,0))
bg=Image.new('RGBA',strip.size,(205,228,240,255)); bg.alpha_composite(strip); bg=bg.convert('RGB'); bg.save('이음매_시험3.png')
z=Image.new('RGB',(5*270,H_*2),(18,18,22))
for j,i in enumerate((1,2,3,4,5)):
    z.paste(bg.crop((i*TW-65,0,i*TW+65,H_)).resize((260,H_*2),Image.NEAREST),(j*270,0))
z.save('이음매_확대3.png')

# ── 덧붙임(12-03 23:43): 걷는 면을 SURF-14에 두면 화면 아래 14px가 빔 → 흙을 28px(두 배) 더 깊고 어둡게 이어 붙임
def pad_bottom():
    for c in 'abc':
        p=f'out/fground_{c}.png'; a=np.asarray(Image.open(p)).astype(float)[:174]
        last=a[-3]; base=a[-20:-2,:,:3].reshape(-1,3).mean(0)*0.78
        t=np.linspace(0,1,28)[:,None,None]**0.7
        rows=np.repeat(last[None],28,0); rows[...,:3]=last[None,:,:3]*(1-t)+base*t
        rows[...,:3]+=np.random.default_rng(1).normal(0,2.5,rows[...,:3].shape)*t; rows[...,3]=255
        out=np.concatenate([a[:-2],rows,np.concatenate([base,[255]])[None,None].repeat(960,1)])[:202]
        Image.fromarray(np.clip(out,0,255).astype('uint8'),'RGBA').save(p)
