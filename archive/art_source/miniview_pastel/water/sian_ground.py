exec(open("/tmp/sky/prev/sian_sky.py").read().split("\nif __name__")[0])
import os
SKY=L('/tmp/sky/fsky_s65.png'); SKY=SKY.resize((SKY.width//2,118),Image.LANCZOS)
WT=[L(f'/tmp/water/out/wground_{c}.png') for c in 'abc']; WT=[t.resize((480,round(t.height/2)),Image.LANCZOS) for t in WT]
T=WT; LINE=55; PR=[Image.new('RGBA',(480,142))]*7
W=EVW*2; out=Image.new('RGB',(W,EVH*4+70),(24,24,28)); d=ImageDraw.Draw(out)
d.text((10,4),'지금 보이는 것(물가 · 픽셀)',fill=(230,230,230),font=F)
TOP=[L(A+f'expedition/water_{c}.png') for c in 'abcd']; LOW=[L(A+f'expedition/wdirt_{c}.png') for c in 'ab']
cv=Image.new('RGBA',(EVW,EVH),(27,35,31,255))
for n,x in [('o_w_birch',20),('o_w_willow',110),('o_w_post',230),('o_w_boulder',310),('o_w_reeds',390),('o_w_boat',470)]:
    p=alpha(sc(L(A+'expedition/'+n+'.png'),0.8),0.45); cv.alpha_composite(p,(x-60,SURF+2-p.height))
for k in range(16): cv.alpha_composite(LOW[(k*7919)%2],(k*32,SURF+28))
for k in range(16): cv.alpha_composite(TOP[((k*7919)%97)%4],(k*32,SURF-16))
for n,k in enumerate(RUN):
    x=270-54*n; f=sc(RF[k][(n*3)%10],84/208); cv.alpha_composite(f,(round(x-129*84/208),round(SURF-317*84/208)))
out.paste(cv.resize((W,EVH*2),Image.NEAREST).convert('RGB'),(0,30))
d.text((10,EVH*2+36),'고친 뒤 — 물가 ⑤ 강둑(새) + 숲의 ①②③ · ④는 아직 없음',fill=(230,230,230),font=F)
out.paste(new6(500,0).resize((W,EVH*2),Image.LANCZOS).convert('RGB'),(0,EVH*2+64)); out.save('/tmp/water/prev/물가바닥_지금과_고친뒤.png')
