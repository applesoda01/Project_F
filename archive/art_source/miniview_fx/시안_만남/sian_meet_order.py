import math
src=open('/tmp/meet/sian2.py').read(); exec(src[:src.index('ts=[')])
from PIL import ImageDraw, ImageFont
F=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc',16)
def walkf(k,i):
    im=L(A+'lobby_iso/chr/'+k+'_walk.webp'); fw,fh,cols=160,200,12
    return sc(im.crop(((i%cols)*fw,(i//cols)*fh,(i%cols)*fw+fw,(i//cols)*fh+fh)),76/129)
WW=[walkf('warrior_m',i) for i in range(24)]; RW=[walkf('rogue_m',i) for i in range(24)]
WA=[sc(frame(A+'expedition_sd/warrior_m_attack_horiz.webp',i),76/129) for i in range(16)]
SCROLL=64   # 걷는 걸음 하나에 땅이 흐르는 몫 [임시]
def base_s(off):
    cv=Image.new('RGBA',(EVW,EVH),(27,35,31,255))
    for n,x in PROPS+[('o_pine',590),('o_oak',700)]:
        p=alpha(sc(L(A+'expedition/'+n+'.png'),0.8),0.45); cv.alpha_composite(p,(round(x-off*0.4),SURF+2-p.height))
    return cv
def ground_s(cv,off):
    o=round(off)%64
    for i in range(-2,18):
        cv.alpha_composite(LOW[((i+ (round(off)//32))*7919)%2],(i*32-round(off)%32,SURF+28))
    for i in range(-2,18):
        cv.alpha_composite(TOP[(((i+(round(off)//32))*7919)%97)%2],(i*32-round(off)%32,SURF-16))
def act_at(cv,im,x,ax=80):
    k=76/129; cv.alpha_composite(im,(round(x-ax*k),round(SURF-197*k)))
def mon(t,hx,t0=0.30,du=0.50):
    # 걷는 걸음의 0.30 ~ 0.80에 튀어 올라 내려앉음(0.50걸음) · 0.80 ~ 0.92 눌림
    u=min(1,max(0,(t-t0)/du)); x=hx+40-40*u
    y=(1-u)*(SURF+70)+u*SURF - 4*70*u*(1-u) - (1-u)*u*40
    rot=-40*(1-u)**1.5; dark=0.35*(1-u); sq=1.0
    if t0+du<=t<t0+du+0.12: sq=1-0.18*math.sin(math.pi*(t-t0-du)/0.12)
    im=sc(BossS[int(t*10)%8],BK) if False else sc(DogS[int(t*10)%8],46/129)
    if dark>0: im=Image.merge('RGBA',[*ImageEnhance.Brightness(im.convert('RGB')).enhance(1-dark).split(),im.getchannel('A')])
    if rot: im=im.rotate(rot,resample=Image.BICUBIC,expand=True)
    if sq!=1.0: im=im.resize((round(im.width*(2-sq)),round(im.height*sq)),Image.LANCZOS)
    return im,(round(x-im.width/2),round(y-im.height+(6 if rot else 0))),(u<1 and t>=t0)
DogS=[frame(A+'expedition_sd/mon_dog_idle.webp',i) for i in range(8)]
HXS=[330,385,440]
T0=[0.12,0.24,0.36]; DU=0.42   # 앞의 놈부터 0.12걸음씩 늦게 · 저마다 0.42걸음 [임시]
def sceneA(t):
    """걷는 걸음(칸에 닿기 직전): 땅이 흐르고 일행은 걷고, 0.30부터 들개 둘이 튀어 올라 0.80에 내려앉음. 땅은 걸음 끝에 멈춤 — 들개는 땅과 함께 흐름"""
    off=SCROLL*t; cv=base_s(off); shift=SCROLL*(1-t)
    ims=[mon(t,hx+shift,t0,DU) for hx,t0 in zip(HXS,T0) if t>=t0]
    for im,p,beh in ims:
        if beh: cv.alpha_composite(im,p)
    ground_s(cv,off)
    for im,p,beh in ims:
        if not beh: cv.alpha_composite(im,p)
    f=int(t*24)%24; act_at(cv,RW[f],270-54); act_at(cv,WW[f],270)
    for hx,t0 in zip(HXS,T0):
        if t>=t0+DU:
            s=(t-t0-DU)/0.35
            for dx in (-22,-8,8,22):
                p=sc(PUFF,(16+8*s)/PUFF.width); p=alpha(p,0.75*max(0,1-s))
                cv.alpha_composite(p,(round(hx+shift+dx*(0.6+0.6*s)-p.width/2),round(SURF-6-p.height/2-4*s)))
    return cv
def sceneB(t):
    """싸움 첫 걸음: 땅은 멈춤 · 들개는 서 있음 · 전사가 휘둘러 0.30에 닿음(숫자 · 붉은 번쩍임) — 달려감(42-13)은 줄임"""
    cv=base_s(SCROLL); 
    ground_s(cv,SCROLL)
    for j,hx in enumerate(HXS):
        im=sc(DogS[int((1+t)*10)%8],46/129)
        if j==0 and 0.30<=t<0.45: im=Image.merge('RGBA',[*Image.new('RGB',im.size,(230,60,50)).split(),im.getchannel('A')])
        cv.alpha_composite(im,(round(hx-im.width/2),SURF-im.height))
    if t<0.15:
        s=(0.15-t)/0.15*0.35
        for hx in HXS:
            for dx in (-22,-8,8,22):
                p=sc(PUFF,(24)/PUFF.width); p=alpha(p,0.75*s)
                cv.alpha_composite(p,(round(hx+dx*1.2-p.width/2),round(SURF-10-p.height/2)))
    act_at(cv,RW[0],270-54)
    f=min(15,int(t*16)); act_at(cv,WA[f],270,ax=128)
    if t>=0.30:
        d=ImageDraw.Draw(cv); u=t-0.30; x=HXS[0]-6-30*u; y=SURF-60-80*u+150*u*u
        d.text((round(x),round(y)),'38',fill=(255,241,194),font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc',16),stroke_width=2,stroke_fill=(18,10,6))
    return cv
ts=[0.0,0.1,0.2,0.3,0.4,0.5,0.6,0.7,0.8,0.9]
W,H=EVW*2,EVH*2
sheet=Image.new('RGB',(W*5+8*4,(H+26)*4),(18,18,22)); d=ImageDraw.Draw(sheet)
for row,(fn,lab) in enumerate([(sceneA,'걷는 걸음(차례로 등장)'),(sceneB,'싸움의 첫 걸음')]):
    for n,t in enumerate(ts):
        f=fn(t).resize((W,H),Image.NEAREST).convert('RGB'); cx=(n%5)*(W+8); cy=(row*2+n//5)*(H+26)
        sheet.paste(f,(cx,cy+26)); d.text((cx+6,cy+3),f'{lab} {t:.1f}',fill=(230,230,230),font=F)
sheet.save('만남4_차례로_등장.png')
g=[sceneA(i/30).resize((W,H),Image.NEAREST).convert('P',palette=Image.ADAPTIVE) for i in range(30)]+[sceneB(i/30).resize((W,H),Image.NEAREST).convert('P',palette=Image.ADAPTIVE) for i in range(30)]
g+=[g[-1]]*15
g[0].save('만남4_차례로_등장.gif',save_all=True,append_images=g[1:],duration=33,loop=0)
print('ok3')
