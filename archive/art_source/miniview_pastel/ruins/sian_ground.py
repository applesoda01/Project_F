exec(open('/tmp/trail/prev/sian_trail_ground.py').read().split("W=EVW*2; out=")[0])
RT=[L(f'/tmp/ruins/out/rground_{c}.png') for c in 'abc']; RT=[t.resize((480,round(t.height/2)),Image.LANCZOS) for t in RT]
LINE=55
T,PR=RT,EMPTY
W=EVW*2; out=Image.new('RGB',(W,EVH*6+110),(24,24,28)); d=ImageDraw.Draw(out)
d.text((10,4),'지금 보이는 것(유적 · 픽셀)',fill=(230,230,230),font=F)
TOP=[L(A+f'expedition/ruins_{c}.png') for c in 'abc']; LOW=[L(A+f'expedition/rdirt_{c}.png') for c in 'ab']
cv=Image.new('RGBA',(EVW,EVH),(27,35,31,255))
for n,x in [('o_r_pillar',20),('o_r_arch',110),('o_r_column',230),('o_r_head',310),('o_r_urn',390),('o_r_wall',470)]:
    p=alpha(sc(L(A+'expedition/'+n+'.png'),0.8),0.45); cv.alpha_composite(p,(x-60,SURF+2-p.height))
for k in range(16): cv.alpha_composite(LOW[(k*7919)%2],(k*32,SURF+28))
for k in range(16): cv.alpha_composite(TOP[((k*7919)%97)%3],(k*32,SURF-16))
for n,k in enumerate(RUN):
    x=270-54*n; f=sc(RF[k][(n*3)%10],84/208); cv.alpha_composite(f,(round(x-129*84/208),round(SURF-317*84/208)))
out.paste(cv.resize((W,EVH*2),Image.NEAREST).convert('RGB'),(0,30))
d.text((10,EVH*2+36),'고친 뒤 — 유적 ⑤ 바닥(새) + 숲의 ①②③ · ④는 아직 없음',fill=(230,230,230),font=F)
out.paste(new6(500,0).resize((W,EVH*2),Image.LANCZOS).convert('RGB'),(0,EVH*2+64))
d.text((10,EVH*4+70),'같은 자리 다른 장면',fill=(230,230,230),font=F)
out.paste(new6(1700,12).resize((W,EVH*2),Image.LANCZOS).convert('RGB'),(0,EVH*4+98))
out.save('/tmp/ruins/prev/유적바닥_지금과_고친뒤.png')
fr=[new6(i*10,i).convert('RGB').quantize(160) for i in range(150)]
fr[0].save('/tmp/ruins/prev/유적바닥_흘러감.gif',save_all=True,append_images=fr[1:],duration=50,loop=0)
