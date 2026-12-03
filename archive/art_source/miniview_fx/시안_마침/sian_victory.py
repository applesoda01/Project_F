src=open('/tmp/meet/sian8.py').read(); exec(src[:src.index('def sceneE')])
RI=sc(frame(A+'expedition_sd/rogue_m_attack_stab.webp',0),76/129)
RR=L(A+'expedition_sd/run_rogue_m.webp'); RNR=[sc(RR.crop(((i%10)*258,(i//10)*322,(i%10)*258+258,(i//10)*322+322)),76/208) for i in range(10)]
def hop(t,t0):
    # 0.14걸음짜리 깡충 두 번(12px) · 두 번째는 조금 낮게
    out=0
    for j,(s,h) in enumerate(((t0,12),(t0+0.16,8))):
        u=(t-s)/0.14
        if 0<=u<=1: out=-h*4*u*(1-u)
    return round(out)
def sceneV(t):
    """마지막 적이 사라진 걸음의 다음: 0.00 ~ 0.10 그대로 → 0.10 · 0.26에 일행이 함께 깡충(두 번) → 0.50 「의뢰 성공」 → 0.60부터 뛰어 나감"""
    cv=base_s(0); ground_s(cv,0); k=76/129
    for im,x,dl,RS in ((RI,216,0.0,RNR),(WI,270,0.03,RN)):
        if t<0.60: cv.alpha_composite(im,(round(x-128*k),round(SURF-197*k)+hop(t,0.10+dl)))
        else:
            xx=x+150*(t-0.60); r=RS[int(t*24)%10]; cv.alpha_composite(r,(round(xx-129*76/208),round(SURF-317*76/208)))
    if t>=0.50:
        d=ImageDraw.Draw(cv); d.text((150,22),'의뢰 성공! 길드로 돌아갑니다',fill=(255,241,194),font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc',15),stroke_width=2,stroke_fill=(18,10,6))
    return cv
ts=[0.0,0.10,0.15,0.20,0.26,0.32,0.40,0.50,0.65,0.85]
W,H=EVW*2,EVH*2
sheet=Image.new('RGB',(W*5+8*4,(H+26)*2),(18,18,22)); d=ImageDraw.Draw(sheet)
for n,t in enumerate(ts):
    f=sceneV(t).resize((W,H),Image.NEAREST).convert('RGB'); cx=(n%5)*(W+8); cy=(n//5)*(H+26)
    sheet.paste(f,(cx,cy+26)); d.text((cx+6,cy+3),f'이긴 순간 · {t:.2f} 걸음',fill=(230,230,230),font=F)
sheet.save('마침2_이긴_순간_깡충.png')
g=[sceneV(i/30).resize((W,H),Image.NEAREST).convert('P',palette=Image.ADAPTIVE) for i in range(33)]; g+=[g[-1]]*15
g[0].save('마침2_이긴_순간_깡충.gif',save_all=True,append_images=g[1:],duration=33,loop=0)
print('ok9')
