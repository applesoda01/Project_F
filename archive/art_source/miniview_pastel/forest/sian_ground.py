exec(open('/tmp/meet/sian.py').read().split('BK=')[0])
import numpy as np
from PIL import ImageFilter, ImageDraw, ImageFont
O='/tmp/gnd/out/'
T=[L(O+f'fground_{c}.png') for c in 'abc']; T=[t.resize((480,round(t.height/2)),Image.LANCZOS) for t in T]
LINE=33
SH=L(O+'shadow.png')
def shadow(w): s=sc(SH,w/SH.width); return alpha(s.resize((w,max(4,round(w*0.2)))),0.28)
RUN=['warrior_m','rogue_f','mage_f','cleric_m']
def runf(k,i):
    im=L(A+'expedition_sd/run_'+k+'.webp'); fw,fh,cols=258,322,10
    f=im.crop(((i%cols)*fw,(i//cols)*fh,(i%cols)*fw+fw,(i//cols)*fh+fh)); return f
SL=[frame(A+'expedition_sd/mon_slime_idle.webp',i) for i in range(8)]
RF={k:[runf(k,i) for i in range(10)] for k in RUN}
def sky(cv):
    a=np.zeros((EVH,EVW,4),np.uint8); y=np.linspace(0,1,EVH)[:,None]
    for c,(t,b) in enumerate(((190,232),(222,240),(242,236))): a[...,c]=(t+(b-t)*y).astype(np.uint8)
    a[...,3]=255; cv.alpha_composite(Image.fromarray(a,'RGBA'))
ORD=[0,1,2,0,2,1,0]
def new_frame(scroll,i):
    cv=Image.new('RGBA',(EVW,EVH)); sky(cv)
    x0=-(scroll%(480*6)); 
    for j in range(8): cv.alpha_composite(T[ORD[(j+int(scroll//480))%6]] if False else T[ORD[j%6]],(int(x0+j*480),SURF-14-LINE))
    for n,k in enumerate(RUN):
        x=270-54*n; s=shadow(34); cv.alpha_composite(s,(x-17,SURF-s.height//2))
        f=sc(RF[k][(i+n*3)%10],84/208); cv.alpha_composite(f,(round(x-129*84/208),round(SURF-317*84/208)))
    s=shadow(40); cv.alpha_composite(s,(400-20,SURF-s.height//2))
    m=sc(SL[i%8],60/129); cv.alpha_composite(m,(round(400-128*60/129),round(SURF-197*60/129)))
    return cv
def old_frame(i):
    cv=base(); ground(cv)
    for n,k in enumerate(RUN):
        x=270-54*n; f=sc(RF[k][(i+n*3)%10],84/208); cv.alpha_composite(f,(round(x-129*84/208),round(SURF-317*84/208)))
    m=sc(SL[i%8],60/129); cv.alpha_composite(m,(round(400-128*60/129),round(SURF-197*60/129)))
    return cv
F=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',20)
def board(a,b):
    W=EVW*2; out=Image.new('RGB',(W,EVH*4+70),(24,24,28)); d=ImageDraw.Draw(out)
    d.text((10,4),'지금 보이는 것',fill=(230,230,230),font=F); out.paste(a.resize((W,EVH*2),Image.NEAREST).convert('RGB'),(0,30))
    d.text((10,EVH*2+36),'고친 뒤 — 숲 바닥(GPT) · 하늘은 자리만 잡은 임시 색',fill=(230,230,230),font=F); out.paste(b.resize((W,EVH*2),Image.LANCZOS).convert('RGB'),(0,EVH*2+64))
    return out
board(old_frame(0),new_frame(0,0)).save('/tmp/gnd/prev/숲바닥_지금과_고친뒤.png')
# 스크롤 GIF: 바닥 속도 1, 한 칸 6px, 이음매 다섯 번 지나감
fr=[]; 
for i in range(0,400):
    if i%2: continue
    fr.append(new_frame(i*7.2,i//2).resize((EVW*2,EVH*2),Image.LANCZOS).convert('RGB'))
fr[0].save('/tmp/gnd/prev/숲바닥_흘러감.gif',save_all=True,append_images=fr[1:],duration=50,loop=0)
print(len(fr))
