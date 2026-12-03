src=open('/tmp/meet/sian6.py').read(); exec(src[:src.index('WX=270')])
WX=270
def sceneL(t,mode):
    """체력 0.22(30% 아래). 가: 막대가 붉게 깜빡임(1초에 두 번) / 나: 가 + 몸이 숨을 몰아쉬듯 들썩(1초에 두 번 · 2px)"""
    cv=base_s(0); ground_s(cv,0)
    act_at(cv,RW[0],WX-54)
    dy=0
    if mode=='나': dy=round(2*abs(math.sin(math.pi*2*t)))
    k=76/129; cv.alpha_composite(WI,(round(WX-128*k),round(SURF-197*k)+dy))
    on=(int(t*4)%2==0)
    bar(cv,WX-54,SURF-92,0.8)
    bar(cv,WX,SURF-92,0.22,(232,67,58) if on else (150,40,36))
    return cv
W,H=EVW*2,EVH*2
frames=[]
for i in range(60):
    t=i/30
    a=sceneL(t,'가').resize((W,H),Image.NEAREST); b=sceneL(t,'나').resize((W,H),Image.NEAREST)
    cv=Image.new('RGB',(W*2+12,H+30),(18,18,22)); cv.paste(a.convert('RGB'),(0,30)); cv.paste(b.convert('RGB'),(W+12,30))
    d=ImageDraw.Draw(cv); d.text((8,5),'가  막대가 붉게 깜빡임',fill=(230,230,230),font=F); d.text((W+20,5),'나  가 + 몸이 숨을 몰아쉬듯 들썩',fill=(230,230,230),font=F)
    frames.append(cv.convert('P',palette=Image.ADAPTIVE))
frames[0].save('위기2_낮은_체력.gif',save_all=True,append_images=frames[1:],duration=33,loop=0)
print('ok7')
