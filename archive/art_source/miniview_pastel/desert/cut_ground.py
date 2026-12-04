import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as ndi
src=np.asarray(Image.open('/tmp/desert/gpt_desert_ground.png').convert('RGB')).astype(int)
def key(a):
    r,g,b=a[...,0],a[...,1],a[...,2]
    mag=((np.minimum(r,b)-g)>40)&(r>120)&(b>120)
    al=np.where(mag,0,255).astype(np.uint8)
    near=(al>0)&ndi.binary_dilation(al==0,iterations=3); tint=(np.minimum(r,b)-g)>28; al[near&tint]=0
    # 분홍 번짐 빼기(가는 풀잎): 둘레 5px 안의 화소에서 min(r,b)가 g보다 크면 그만큼 r · b를 깎음
    edge=(al>0)&ndi.binary_dilation(al==0,iterations=5); a2=a.copy()
    m=np.minimum(a2[...,0],a2[...,2]); ex=np.clip(m-a2[...,1],0,None)*edge
    a2[...,0]=a2[...,0]-ex; a2[...,2]=a2[...,2]-ex; a=a2
    return np.dstack([a.astype(np.uint8),al])
S=2; SOIL=134; TUFT=110; TW=480*S; R=110
strips=[]
for surf,bot in ((170,274),(448,562),(732,840)):
    bot-=3  # 아래 끝의 분홍 줄 빼기
    up=round(TUFT*(bot-surf)/SOIL)
    im=Image.fromarray(key(src[surf-up:bot+1,30:1505]),'RGBA').resize((round(1475*SOIL/(bot-surf)),TUFT+SOIL),Image.LANCZOS)
    strips.append(np.asarray(im).astype(float))
def busy(a):
    rgb=a[...,:3]; mx=rgb.max(2); mn=rgb.min(2); sat=(mx-mn)/np.maximum(mx,1)
    rock=((sat<0.32)&(a[...,3]>200))[TUFT-6:]
    g=rgb.mean(2); e=np.abs(np.diff(g,axis=1,prepend=g[:,:1]))[TUFT-6:]*(a[TUFT-6:,:,3]/255)
    col=rock.sum(0)*40+e.mean(0)
    return ndi.uniform_filter1d(col.astype(float),R+20)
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
    t=None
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
    tiles.append(Image.fromarray(np.clip(seg,0,255).astype('uint8'),'RGBA')); print(k,x0)
for k,t in enumerate(tiles): t.save(f'/tmp/desert/out/dground_{"abc"[k]}.png')
order='ABCACB'; H_=TUFT+SOIL; strip=Image.new('RGBA',(TW*len(order),H_))
for i,ch in enumerate(order): strip.alpha_composite(tiles['ABC'.index(ch)],(i*TW,0))
bg=Image.new('RGBA',strip.size,(205,228,240,255)); bg.alpha_composite(strip); bg=bg.convert('RGB'); bg.save('/tmp/desert/이음매_시험.png')
z=Image.new('RGB',(5*270,H_*2),(18,18,22))
for j,i in enumerate((1,2,3,4,5)):
    z.paste(bg.crop((i*TW-65,0,i*TW+65,H_)).resize((260,H_*2),Image.NEAREST),(j*270,0))
z.save('/tmp/desert/이음매_확대.png')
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
    a[...,3]=al   # 물가: 덜 티 나는 세로 길로 자르므로 풀잎을 지우지 않음
    print(k,'line',line,'removed',int(kill.sum()))
    im=Image.fromarray(a,'RGBA'); im.save(f'/tmp/desert/out/dground_{"abc"[k]}.png'); fixed.append(im)
strip=Image.new('RGBA',(TW*len(order),H_))
for i,ch in enumerate(order): strip.alpha_composite(fixed['ABC'.index(ch)],(i*TW,0))
bg=Image.new('RGBA',strip.size,(205,228,240,255)); bg.alpha_composite(strip); bg=bg.convert('RGB'); bg.save('/tmp/desert/이음매_시험3.png')
z=Image.new('RGB',(5*270,H_*2),(18,18,22))
for j,i in enumerate((1,2,3,4,5)):
    z.paste(bg.crop((i*TW-65,0,i*TW+65,H_)).resize((260,H_*2),Image.NEAREST),(j*270,0))
z.save('/tmp/desert/이음매_확대3.png')
