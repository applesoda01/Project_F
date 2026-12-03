exec(open('/tmp/sky/prev/sian_sky.py').read().split("\nif __name__")[0])
import os
SKY=L('/tmp/sky/fsky_s65.png'); SKY=SKY.resize((SKY.width//2,118),Image.LANCZOS)
TF=T
TT=[L(f'/tmp/trail/out/tground_{c}.png') for c in 'abc']; TT=[t.resize((480,round(t.height/2)),Image.LANCZOS) for t in TT]
PR_F=PR; EMPTY=[Image.new('RGBA',(480,142))]*7
def scene(ground,props,s,i):
    global T,PR
    T,PR=ground,props; f=new6(s,i); return f
W=EVW*2; out=Image.new('RGB',(W,EVH*6+110),(24,24,28)); d=ImageDraw.Draw(out)
d.text((10,4),'지금 보이는 것(오솔길 = 「길」 묶음 · 풀밭 픽셀)',fill=(230,230,230),font=F)
# 지금의 길 묶음: 풀밭 바닥 + 울타리 · 가로등 · 참나무
TOP=[L(A+f'expedition/grass_{c}.png') for c in 'abc']; LOW=[L(A+f'expedition/dirt_{c}.png') for c in 'ab'] if os.path.exists(A+'expedition/dirt_a.png') else LOW
cv=Image.new('RGBA',(EVW,EVH),(27,35,31,255))
for n,x in [('o_fence',20),('o_lamp',120),('o_oak',200),('o_fence',300),('o_bush',380),('o_lamp',480)]:
    p=alpha(sc(L(A+'expedition/'+n+'.png'),0.8),0.45); cv.alpha_composite(p,(x-60,SURF+2-p.height))
for k in range(16): cv.alpha_composite(LOW[(k*7919)%len(LOW)],(k*32,SURF+28))
for k in range(16): cv.alpha_composite(TOP[((k*7919)%97)%3],(k*32,SURF-16))
for n,k in enumerate(RUN):
    x=270-54*n; f=sc(RF[k][(n*3)%10],84/208); cv.alpha_composite(f,(round(x-129*84/208),round(SURF-317*84/208)))
out.paste(cv.resize((W,EVH*2),Image.NEAREST).convert('RGB'),(0,30))
d.text((10,EVH*2+36),'고친 뒤 — 오솔길 ⑤ 바닥(새) + 숲의 ①②③ · ④는 아직 없음',fill=(230,230,230),font=F)
out.paste(scene(TT,EMPTY,500,0).resize((W,EVH*2),Image.LANCZOS).convert('RGB'),(0,EVH*2+64))
d.text((10,EVH*4+70),'견줌 — 숲(⑤ 숲 바닥 · ④ 숲 지형지물)',fill=(230,230,230),font=F)
out.paste(scene(TF,PR_F,500,0).resize((W,EVH*2),Image.LANCZOS).convert('RGB'),(0,EVH*4+98))
out.save('/tmp/trail/prev/오솔길바닥_지금과_고친뒤.png')
T,PR=TT,EMPTY
fr=[new6(i*10,i).convert('RGB').quantize(160) for i in range(150)]
fr[0].save('/tmp/trail/prev/오솔길바닥_흘러감.gif',save_all=True,append_images=fr[1:],duration=50,loop=0)
