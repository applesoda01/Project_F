# 걷는 장면 시안 — 새 의뢰서의 미니뷰 · 칸 사이의 걷는 두 걸음(한 걸음 = 1초)에 땅이 흐름
import numpy as np
from PIL import Image, ImageDraw, ImageFont
A='/home/claude/project_f/prototype/assets/'; AP=A+'expedition_pastel/'
EVW,EVH,SURF=480,203,150
L=lambda p: Image.open(p).convert('RGBA')
def half(im,w=480): return im.resize((w,round(im.height/2)),Image.LANCZOS)
SKY=L(AP+'forest_sky.webp'); SKY=SKY.resize((640,118),Image.LANCZOS)
MT=[L(AP+f'forest_mtn_{c}.webp').resize((480,118),Image.LANCZOS) for c in 'abc']
FAR=[half(L(AP+f'forest_far_{c}.webp')) for c in 'abc']
PR=[L(AP+f'forest_props_{n}.webp').resize((480,142),Image.LANCZOS) for n in range(1,8)]
GR=[half(L(AP+f'forest_ground_{c}.webp')) for c in 'abc']
SH=L(AP+'shadow.webp') if __import__('os').path.exists(AP+'shadow.webp') else L(AP+[f for f in __import__('os').listdir(AP) if 'shadow' in f][0])
ABCACB=[0,1,2,0,2,1]; PROPS=[1,4,2,5,3,6,7,2,4,1,7,3,5,6]
def row(cv,tiles,order,y,off,w=480):
    i0=int(np.floor(off/w)); o=round(off); i=i0
    while i*w-o<EVW:
        cv.alpha_composite(tiles[order[i%len(order)]],(i*w-o,y)); i+=1
def shadow(cv,x,w,a=0.28):
    s=SH.resize((w,max(4,round(w*0.2))),Image.LANCZOS); al=s.split()[3].point(lambda v:int(v*a)); s.putalpha(al); cv.alpha_composite(s,(round(x-w/2),SURF-s.height//2))
KEYS=['warrior_m','rogue_f','mage_f','cleric_m']
def walkf(k,i):
    im=L(A+'lobby_iso/chr/'+k+'_walk.webp'); fw,fh,cols=160,200,12
    f=im.crop(((i%cols)*fw,(i//cols)*fh,(i%cols)*fw+fw,(i//cols)*fh+fh)); s=84/129; return f.resize((round(fw*s),round(fh*s)),Image.LANCZOS)
WF={k:[walkf(k,i) for i in range(24)] for k in KEYS}
def monf(i):
    im=L(A+'expedition_sd/mon_slime_idle.webp'); fw,fh,cols=256,220,8
    f=im.crop(((i%cols)*fw,(i//cols)*fh,(i%cols)*fw+fw,(i//cols)*fh+fh)); s=60/129; return f.resize((round(fw*s),round(fh*s)),Image.LANCZOS)
MF=[monf(i) for i in range(16)]
def frame(F,t,cam0=0):
    """t = 걸음(초). 0 ~ 0.6 섬 · 0.6 ~ 2.6 걷는 두 걸음 · 2.6 ~ 섬"""
    walked=min(2.0,max(0.0,t-0.6)); cam=cam0+F*walked; walking=0.6<=t<2.6
    cv=Image.new('RGBA',(EVW,EVH),(236,242,236,255))
    ss=t*6; [cv.alpha_composite(SKY,(int(-(ss%640)+j*640),0)) for j in range(2)]
    row(cv,MT,[0,1,2],0,cam*0.1); row(cv,FAR,ABCACB,SURF-8-FAR[0].height,cam*0.3); row(cv,PR,[p-1 for p in PROPS],0,cam*0.6)
    mons=[]
    if t>=1.6:
        sf=min(1.0,t-1.6)
        for j,mx in enumerate((346,400)):
            e=sf-0.12*(j+1) if t<2.6 else 1
            if e<0: continue
            u=min(1.0,e/0.42); dy=320*u*u-380*u+60 if u<1 else 0
            mons.append((mx+F*(1-sf) if t<2.6 else mx, dy, u, j))
    def drawm(m):
        x,dy,u,j=m; f=MF[(int(t*10)+j*5)%16]; s=60/129
        if u>=1: shadow(cv,x,40)
        cv.alpha_composite(f,(round(x-128*s),round(SURF-197*s+dy)))
    for m in mons:
        if m[2]<0.5: drawm(m)
    row(cv,GR,ABCACB,SURF-47,cam)
    for m in mons:
        if m[2]>=0.5: drawm(m)
    for n,k in enumerate(KEYS):
        x=270-54*n; shadow(cv,x,34); s=84/129
        fi=(int((t-0.6)*24)+n*7)%24 if walking else 0
        cv.alpha_composite(WF[k][fi],(round(x-80*s),round(SURF-197*s)))
    return cv
if __name__=='__main__':
    Fb=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',18)
    rows=((48,'가. 한 걸음에 48px(2부 원정의 걷기와 같은 빠르기)'),(95,'나. 한 걸음에 95px(보스가 들어올 때와 같은 빠르기)'))
    frames=[]
    for n in range(84):
        t=n/20; out=Image.new('RGB',(960,(406+34)*2),(24,24,28)); d=ImageDraw.Draw(out)
        for r,(F,lab) in enumerate(rows):
            y=r*440; st='칸을 마침' if t<0.6 else '걷는 걸음 1' if t<1.6 else '걷는 걸음 2 — 다음 칸의 몬스터가 땅과 함께 흘러와 튀어 오름' if t<2.6 else '다음 칸 — 싸움이 시작됨'
            d.text((10,y+5),f'{lab} · {st}',fill=(230,230,230),font=Fb)
            out.paste(frame(F,t).resize((960,406),Image.LANCZOS).convert('RGB'),(0,y+34))
        frames.append(out.quantize(128))
    frames[0].save('/tmp/walk/걷는장면_빠르기_견줌.gif',save_all=True,append_images=frames[1:],duration=50,loop=0)
    # 멈춘 그림: 걷기 전 · 두 걸음 뒤
    sheet=Image.new('RGB',(960+10,(203+26)*2),(24,24,28)); d=ImageDraw.Draw(sheet); F2=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',14)
    for r,(F,lab) in enumerate(rows):
        for c,(t,nm) in enumerate(((0.3,'걷기 전'),(3.0,'두 걸음 뒤'))):
            x=c*490; y=r*229; d.text((x+4,y+3),f'{lab[:2]} {F}px — {nm}(땅이 {F*2 if c else 0}px 흐름)',fill=(230,230,230),font=F2); sheet.paste(frame(F,t).convert('RGB'),(x,y+24))
    sheet.save('/tmp/walk/걷는장면_앞뒤.png')
    # 의뢰마다 다른 처음 자리(숲 틀 넷)
    sheet=Image.new('RGB',(960+10,(203+26)*2),(24,24,28)); d=ImageDraw.Draw(sheet)
    for n,c0 in enumerate((0,1730,4210,7650)):
        x=(n%2)*490; y=(n//2)*229; d.text((x+4,y+3),f'숲 — 의뢰 {n+1}의 처음 자리(지금은 넷 모두 첫째 그림과 같음)' if n else '숲 — 의뢰 1의 처음 자리(지금 게임에서 늘 보이는 그림)',fill=(230,230,230),font=F2); sheet.paste(frame(95,0.3,c0).convert('RGB'),(x,y+24))
    sheet.save('/tmp/walk/의뢰마다_처음자리.png')
