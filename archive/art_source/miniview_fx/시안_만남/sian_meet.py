import math
from PIL import Image, ImageEnhance
A='/home/claude/project_f/prototype/assets/'; K='/home/claude/project_f/archive/art_source/miniview_fx/kenney/'
EVW,EVH,SURF=480,203,150
def L(p): return Image.open(p).convert('RGBA')
def frame(sheet,i,fw=256,fh=220,cols=8):
    im=L(sheet); return im.crop(((i%cols)*fw,(i//cols)*fh,(i%cols)*fw+fw,(i//cols)*fh+fh))
def sc(im,k): return im.resize((max(1,round(im.width*k)),max(1,round(im.height*k))),Image.LANCZOS)
def alpha(im,a):
    im=im.copy(); px=im.getchannel('A').point(lambda v:int(v*a)); im.putalpha(px); return im
TOP=[L(A+'expedition/forest_a.png'),L(A+'expedition/forest_b.png')]; LOW=[L(A+'expedition/fdirt_a.png'),L(A+'expedition/fdirt_b.png')]
PROPS=[('o_pine',20),('o_oak',150),('o_pine',260),('o_pine',330),('o_oak',420)]
War=sc(frame(A+'expedition_sd/warrior_m_attack_horiz.webp',0),76/129); Rog=sc(frame(A+'expedition_sd/rogue_m_attack_stab.webp',0),76/129)
BossS=[frame(A+'expedition_sd/mon_dogboss_idle.webp',i) for i in range(8)]
PUFF=L(K+'whitePuff08.png')
def base():
    cv=Image.new('RGBA',(EVW,EVH),(27,35,31,255))
    for n,x in PROPS:
        p=alpha(sc(L(A+'expedition/'+n+'.png'),0.8),0.45); cv.alpha_composite(p,(x,SURF+2-p.height))
    return cv
def ground(cv):
    for i in range(16): cv.alpha_composite(LOW[(i*7919)%2],(i*32,SURF+28))
    for i in range(16): cv.alpha_composite(TOP[((i*7919)%97)%2],(i*32,SURF-16))
def actor(cv,im,x):
    k=76/129; cv.alpha_composite(im,(round(x-128*k),round(SURF-197*k)))
BK=45*1.25/129*1.15
def boss_img(i,rot,dark):
    im=sc(BossS[i%8],BK)
    if dark>0: im=Image.merge('RGBA',[*ImageEnhance.Brightness(im.convert('RGB')).enhance(1-dark).split(),im.getchannel('A')])
    if rot: im=im.rotate(rot,resample=Image.BICUBIC,expand=True)
    return im
HX=372   # 보스가 서는 자리(발 가운데)
def scene(t):
    """t = 걸음의 몫(0 ~ 1). 0.00 ~ 0.50: 바닥 뒤에서 포물선으로 튀어 올라 제자리에 내려앉음 · 0.50 ~ 0.62: 눌렸다 펴짐 + 먼지 다섯."""
    cv=base(); u=min(1,t/0.50)
    # 쓰러짐(42-28)의 거꾸로: 시작 = 바닥 아래(발이 SURF+70) · 오른쪽 40px · 기울어짐 40° · 어두움 0.35 → 꼭대기(제자리 위 26px) → 제자리
    x0,y0=HX+40,SURF+70; x1,y1=HX,SURF; apex=-APEX
    x=x0+(x1-x0)*u
    y=(1-u)*y0+u*y1 + 4*apex*u*(1-u) - (1-u)*u*40
    rot=-40*(1-u)**1.5; dark=0.35*(1-u)
    behind = u<1
    im=boss_img(int(t*10),rot,dark)
    sq=1.0
    if t>=0.50 and t<0.62:
        s=(t-0.50)/0.12; sq=1-0.18*math.sin(math.pi*s)
    if sq!=1.0: im=im.resize((round(im.width*(2-sq)),round(im.height*sq)),Image.LANCZOS)
    k=BK; bx=round(x-im.width/2); by=round(y-im.height+ (0 if rot==0 else 6))
    if behind:
        cv.alpha_composite(im,(bx,by)); ground(cv)
    else:
        ground(cv); cv.alpha_composite(im,(bx,by))
    actor(cv,Rog,270-54); actor(cv,War,270)
    if t>=0.50:
        s=(t-0.50)/0.35
        if s<1:
            for j,dx in enumerate((-34,-18,0,18,34)):
                p=sc(PUFF,(18+10*s)/PUFF.width); p=alpha(p,0.75*(1-s))
                cv.alpha_composite(p,(round(HX+dx*(0.6+0.6*s)-p.width/2),round(SURF-6-p.height/2-4*s)))
    return cv
ts=[0.00,0.06,0.12,0.18,0.24,0.30,0.38,0.46,0.54,0.66]
W,H=EVW*2,EVH*2
from PIL import ImageDraw, ImageFont
try: F=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc',16)
except Exception: F=None
# ── 2판: 더 높이(꼭대기 = 제자리 위 70px) · 보통 적 둘(들개 46px)도 ──
DogS=[frame(A+'expedition_sd/mon_dog_idle.webp',i) for i in range(8)]
def mon_img(S,k,i,rot,dark,sq):
    im=sc(S[i%8],k)
    if dark>0: im=Image.merge('RGBA',[*ImageEnhance.Brightness(im.convert('RGB')).enhance(1-dark).split(),im.getchannel('A')])
    if rot: im=im.rotate(rot,resample=Image.BICUBIC,expand=True)
    if sq!=1.0: im=im.resize((round(im.width*(2-sq)),round(im.height*sq)),Image.LANCZOS)
    return im
def pose(t,hx,apex):
    u=min(1,t/0.50); x=hx+40+(-40)*u
    y=(1-u)*(SURF+70)+u*SURF - 4*apex*u*(1-u) - (1-u)*u*40
    rot=-40*(1-u)**1.5; dark=0.35*(1-u); sq=1.0
    if 0.50<=t<0.62: sq=1-0.18*math.sin(math.pi*(t-0.50)/0.12)
    return x,y,rot,dark,sq,u<1
def scene2(t,mons,apex):
    cv=base(); back=[];front=[]
    for S,k,hx in mons:
        x,y,rot,dark,sq,beh=pose(t,hx,apex); im=mon_img(S,k,int(t*10),rot,dark,sq)
        (back if beh else front).append((im,(round(x-im.width/2),round(y-im.height+(6 if rot else 0)))))
    for im,p in back: cv.alpha_composite(im,p)
    ground(cv)
    for im,p in front: cv.alpha_composite(im,p)
    actor(cv,Rog,270-54); actor(cv,War,270)
    if t>=0.50:
        s=(t-0.50)/0.35
        if s<1:
            for S,k,hx in mons:
                for dx in (-22,-8,8,22):
                    p=sc(PUFF,(16+8*s)/PUFF.width); p=alpha(p,0.75*(1-s))
                    cv.alpha_composite(p,(round(hx+dx*(0.6+0.6*s)-p.width/2),round(SURF-6-p.height/2-4*s)))
    return cv
def build(name,mons,apex):
    sheet=Image.new('RGB',(W*5+8*4,(H+22)*2),(18,18,22)); d=ImageDraw.Draw(sheet)
    for n,t in enumerate(ts):
        f=scene2(t,mons,apex).resize((W,H),Image.NEAREST).convert('RGB'); cx=(n%5)*(W+8); cy=(n//5)*(H+22)
        sheet.paste(f,(cx,cy+22)); d.text((cx+6,cy+2),f'{t:.2f} 걸음',fill=(230,230,230),font=F)
    sheet.save(name+'.png')
    g=[scene2(i/30,mons,apex).resize((W,H),Image.NEAREST).convert('P',palette=Image.ADAPTIVE) for i in range(30)]; g+=[g[-1]]*20
    g[0].save(name+'.gif',save_all=True,append_images=g[1:],duration=33,loop=0)
DK=46/129
build('만남2_보스_더높이',[(BossS,BK,HX)],70)
build('만남2_보통적_둘',[(DogS,DK,345),(DogS,DK,410)],70)
print('ok2')
