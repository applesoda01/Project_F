src=open('/tmp/meet/sian3.py').read(); exec(src[:src.index('ts=[0.0')])
POT=L(A+'icons/pot_01.png')
FN=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc',14)
WI=sc(frame(A+'expedition_sd/warrior_m_attack_horiz.webp',0),76/129)
def bar(cv,x,y,v,col=(111,211,106)):
    d=ImageDraw.Draw(cv); w=34; d.rectangle([x-w//2-1,y-1,x+w//2+1,y+5],fill=(20,18,28)); d.rectangle([x-w//2,y,x+w//2,y+4],fill=(42,40,56))
    d.rectangle([x-w//2,y,x-w//2+round(w*v),y+4],fill=col)
def tint(im,rgb,a):
    t=Image.new('RGBA',im.size,rgb+(0,)); m=im.getchannel('A').point(lambda v:int(v*a)); t.putalpha(m); o=im.copy(); o.alpha_composite(t); return o
WX=270
def sceneP(t):
    """물약: 머리 위에 톡 나와(0.00 ~ 0.14) 잠깐 떠 있다가(~ 0.30) 몸 가운데로 내려가 작아지며 들어감(~ 0.52) → 초록 번쩍임 · +42 · 막대가 참"""
    cv=base_s(0); ground_s(cv,0)
    act_at(cv,RW[0],WX-54)
    g=0.0
    if 0.52<=t<0.72: g=0.35*(1-(t-0.52)/0.20)
    act_at(cv,tint(WI,(90,230,110),g) if g>0 else WI,WX,ax=128)
    hp=0.28 if t<0.52 else 0.28+(0.70-0.28)*min(1,(t-0.52)/0.20)
    bar(cv,WX,SURF-92,hp); bar(cv,WX-54,SURF-92,0.8)
    head=SURF-100; top=SURF-122; body=SURF-42
    if t<0.52:
        if t<0.14: u=t/0.14; y=head+(top-head)*u; k=0.5+0.6*u; a=1
        elif t<0.30: y=top+2*math.sin((t-0.14)*30); k=1.1; a=1
        else: u=(t-0.30)/0.22; y=top+(body-top)*(u*u); k=1.1-0.6*u; a=1 if u<0.8 else 1-(u-0.8)/0.2
        p=alpha(sc(POT,26*k/POT.width),a); cv.alpha_composite(p,(round(WX-p.width/2),round(y-p.height/2)))
    if t>=0.52:
        u=t-0.52; x=WX+14+40*u; y=SURF-104-150*u+330*u*u; pop=min(1,u/0.06)
        if u<0.9:
            d=ImageDraw.Draw(cv); f=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc',max(8,round(14*(0.6+0.5*pop))))
            d.text((round(x),round(y)),'+42',fill=(120,230,120),font=f,stroke_width=2,stroke_fill=(18,10,6))
    return cv
ts=[0.0,0.07,0.14,0.22,0.30,0.38,0.46,0.54,0.62,0.80]
W,H=EVW*2,EVH*2
sheet=Image.new('RGB',(W*5+8*4,(H+26)*2),(18,18,22)); d=ImageDraw.Draw(sheet)
for n,t in enumerate(ts):
    f=sceneP(t).resize((W,H),Image.NEAREST).convert('RGB'); cx=(n%5)*(W+8); cy=(n//5)*(H+26)
    sheet.paste(f,(cx,cy+26)); d.text((cx+6,cy+3),f'물약 · {t:.2f} 걸음',fill=(230,230,230),font=F)
sheet.save('위기1_물약.png')
g=[sceneP(i/30).resize((W,H),Image.NEAREST).convert('P',palette=Image.ADAPTIVE) for i in range(30)]; g+=[g[-1]]*15
g[0].save('위기1_물약.gif',save_all=True,append_images=g[1:],duration=33,loop=0)
print('ok6')
