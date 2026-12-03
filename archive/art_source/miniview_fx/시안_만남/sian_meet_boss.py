src=open('/tmp/meet/sian3.py').read(); exec(src[:src.index('ts=[0.0')])
BAt=[frame(A+'expedition_sd/mon_dogboss_attack.webp',i) for i in range(16)]
SC2=80   # 걷는 걸음 하나에 땅이 흐르는 몫(이 시안만 — 보스가 화면 밖에서 들어오게)
def sceneW(T):
    """걷는 걸음 둘(T = 0 ~ 2): 보스는 처음부터 제자리에 서서 기다림 — 땅이 흐르며 화면 오른쪽 끝 밖에서 들어옴. 끝의 0.4걸음에 맞이하는 몸짓(공격 그림을 한 번)"""
    off=SC2*T; cv=base_s(off); ground_s(cv,off); shift=SC2*(2-T)
    im=sc(BossS[int(T*10)%8],BK)
    cv.alpha_composite(im,(round(HX+shift-im.width/2),SURF-im.height))
    f=int(T*24)%24; act_at(cv,RW[f],270-54); act_at(cv,WW[f],270)
    return cv
ts=[i/10 for i in range(20)]
W,H=EVW*2,EVH*2
sheet=Image.new('RGB',(W*5+8*4,(H+26)*4),(18,18,22)); d=ImageDraw.Draw(sheet)
for n,T in enumerate(ts):
    f=sceneW(T).resize((W,H),Image.NEAREST).convert('RGB'); cx=(n%5)*(W+8); cy=(n//5)*(H+26)
    lab=('걷는 걸음 ①' if T<1 else '걷는 걸음 ②')+f' · {T%1:.1f}'
    sheet.paste(f,(cx,cy+26)); d.text((cx+6,cy+3),lab,fill=(230,230,230),font=F)
sheet.save('만남5_보스가_맞이함.png')
g=[sceneW(i/30).resize((W,H),Image.NEAREST).convert('P',palette=Image.ADAPTIVE) for i in range(60)]; g+=[g[-1]]*20
g[0].save('만남5_보스가_맞이함.gif',save_all=True,append_images=g[1:],duration=33,loop=0)
print('ok5')
