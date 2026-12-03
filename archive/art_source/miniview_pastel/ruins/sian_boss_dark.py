exec(open("/tmp/ruins/prev/sian_ruins_far.py").read().split("\nW=EVW*2; out=")[0])
from PIL import ImageEnhance
FAR=[L(f'/tmp/ruins/far/s1.3/rfar_{c}.png') for c in 'abc']; FAR=[p.resize((480,p.height//2),Image.LANCZOS) for p in FAR]
import os
GB=[frame(A+'expedition_sd/mon_goblin_idle.webp',i) for i in range(8)] if os.path.exists(A+'expedition_sd/mon_goblin_idle.webp') else SL
def bg_only(s,i):
    global RUN
    keep=RUN; RUN=[]
    f=new6(s,i); RUN=keep; return f
def scene(dark,tint,s=500,i=0):
    cv=Image.new('RGBA',(EVW,EVH)); 
    # 배경만 그리기: 배우 없이 new6를 부르고, 슬라임 자리는 덮어씀 → 간단히 배경을 따로 만들기
    global SL
    keepSL=SL; SL=[Image.new('RGBA',(10,10))]*8
    b=bg_only(s,i); SL=keepSL
    if dark>0:
        rgb=b.convert('RGB'); rgb=ImageEnhance.Brightness(rgb).enhance(1-dark)
        t=Image.new('RGB',rgb.size,tint); rgb=Image.blend(rgb,t,dark*0.35)
        b=rgb.convert('RGBA')
    for n,k in enumerate(RUN):
        x=270-54*n; sh=shadow(34); b.alpha_composite(sh,(x-17,SURF-sh.height//2))
        f=sc(RF[k][(i+n*3)%10],84/208); b.alpha_composite(f,(round(x-129*84/208),round(SURF-317*84/208)))
    m=sc(GB[i%8],84*1.3/129); sh=shadow(60); b.alpha_composite(sh,(395-30,SURF-sh.height//2)); b.alpha_composite(m,(round(395-128*84*1.3/129),round(SURF-197*84*1.3/129)))
    return b
rows=[('가 — 그대로(밝은 낮)',0,(0,0,0)),('나 — 조금 어둡게(밝기 −25% · 보랏빛)',0.25,(70,60,120)),('다 — 많이 어둡게(밝기 −40% · 잿빛)',0.40,(150,80,90))]
W=EVW*2; out=Image.new('RGB',(W,(EVH*2+34)*3),(24,24,28)); d=ImageDraw.Draw(out)
for r,(label,dk,tn) in enumerate(rows):
    y=r*(EVH*2+34); d.text((10,y+4),label+' — 보스 칸만 · 인물 · 보스는 그대로 밝음',fill=(230,230,230),font=F)
    out.paste(scene(dk,tn).resize((W,EVH*2),Image.LANCZOS).convert('RGB'),(0,y+32))
out.save('/tmp/ruins/prev/유적_보스칸_밝기_견줌.png')
