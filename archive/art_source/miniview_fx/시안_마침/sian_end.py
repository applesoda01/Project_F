src=open('/tmp/meet/sian6.py').read(); exec(src[:src.index('WX=270')])
RF=sc(frame(A+'expedition_sd/rogue_m_fall.webp',15),76/129)
RUN=L(A+'expedition_sd/run_warrior_m.webp')
def runf(i):
    fw,fh,cols=258,322,10; return sc(RUN.crop(((i%cols)*fw,(i//cols)*fh,(i%cols)*fw+fw,(i//cols)*fh+fh)),76/208)
RN=[runf(i) for i in range(10)]
def sceneE(t):
    """마침(성공): 0.0 ~ 0.25 「의뢰 성공」 · 쓰러진 도적은 누운 채 → 0.25에 누운 자리에서 먼지(흰 연기)가 일며 0.08에 걸쳐 사라짐 · 전사는 0.30부터 오른쪽으로 뛰어 나감"""
    cv=base_s(0); ground_s(cv,0)
    k=76/129
    if t<0.33:
        im=RF if t<0.25 else alpha(RF,max(0,1-(t-0.25)/0.08))
        cv.alpha_composite(im,(round(216-128*k),round(SURF-197*k)))
    if t>=0.25:
        s=(t-0.25)/0.30
        if s<1:
            for j,name in enumerate(['whitePuff03','whitePuff08','whitePuff14','whitePuff20']):
                if int(s*4)==j:
                    p=L(K+name+'.png'); p=alpha(sc(p,(30+14*s)/p.width),0.85*(1-s*0.6))
                    for dx in (-14,6):
                        cv.alpha_composite(p,(round(216+dx-p.width/2),round(SURF-12-p.height/2)))
    if t<0.30: act_at(cv,WI,270,ax=128)
    else:
        x=270+150*(t-0.30); im=RN[int(t*24)%10]; cv.alpha_composite(im,(round(x-129*76/208),round(SURF-317*76/208)))
    d=ImageDraw.Draw(cv); d.text((150,22),'의뢰 성공! 길드로 돌아갑니다',fill=(255,241,194),font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc',15),stroke_width=2,stroke_fill=(18,10,6))
    return cv
ts=[0.0,0.15,0.25,0.29,0.33,0.40,0.50,0.65,0.80,1.0]
W,H=EVW*2,EVH*2
sheet=Image.new('RGB',(W*5+8*4,(H+26)*2),(18,18,22)); d=ImageDraw.Draw(sheet)
for n,t in enumerate(ts):
    f=sceneE(t).resize((W,H),Image.NEAREST).convert('RGB'); cx=(n%5)*(W+8); cy=(n//5)*(H+26)
    sheet.paste(f,(cx,cy+26)); d.text((cx+6,cy+3),f'마침 · {t:.2f} 걸음',fill=(230,230,230),font=F)
sheet.save('마침1_먼지와_사라짐.png')
g=[sceneE(i/30).resize((W,H),Image.NEAREST).convert('P',palette=Image.ADAPTIVE) for i in range(36)]; g+=[g[-1]]*15
g[0].save('마침1_먼지와_사라짐.gif',save_all=True,append_images=g[1:],duration=33,loop=0)
print('ok8')
