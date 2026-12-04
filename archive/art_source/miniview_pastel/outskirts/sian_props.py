exec(open("/tmp/sky/prev/sian_sky.py").read().split("\nif __name__")[0])
import os
SKY=L('/tmp/sky/fsky_s65.png'); SKY=SKY.resize((SKY.width//2,118),Image.LANCZOS)
OP=[L(f'/tmp/outs/props/final/oprops_{n}.png').resize((480,142),Image.LANCZOS) for n in range(1,8)]
PR=OP
W=EVW*2; out=Image.new('RGB',(W,EVH*4+70),(24,24,28)); d=ImageDraw.Draw(out)
d.text((10,4),'지금 보이는 것(마을 변두리 = 「풀밭」 묶음 · 픽셀)',fill=(230,230,230),font=F)
TOP=[L(A+f'expedition/grass_{c}.png') for c in 'abc']
LOWF=[f for f in os.listdir(A+'expedition') if f.startswith('dirt_')]
LOW=[L(A+'expedition/'+f) for f in sorted(LOWF)] or [Image.new('RGBA',(32,32),(90,60,40,255))]
cv=Image.new('RGBA',(EVW,EVH),(27,35,31,255))
for n,x in [('o_oak',20),('o_bush',120),('o_flowers',200),('o_rock',300),('o_fence',380),('o_bush',470)]:
    p=alpha(sc(L(A+'expedition/'+n+'.png'),0.8),0.45); cv.alpha_composite(p,(x-60,SURF+2-p.height))
for k in range(16): cv.alpha_composite(LOW[(k*7919)%len(LOW)],(k*32,SURF+28))
for k in range(16): cv.alpha_composite(TOP[((k*7919)%97)%3],(k*32,SURF-16))
for n,k in enumerate(RUN):
    x=270-54*n; f=sc(RF[k][(n*3)%10],84/208); cv.alpha_composite(f,(round(x-129*84/208),round(SURF-317*84/208)))
out.paste(cv.resize((W,EVH*2),Image.NEAREST).convert('RGB'),(0,30))
d.text((10,EVH*2+36),'고친 뒤 — 마을 변두리 ④(새) + 숲의 ①②③ · ⑤ (③은 아직 숲 것)',fill=(230,230,230),font=F)
out.paste(new6(500,0).resize((W,EVH*2),Image.LANCZOS).convert('RGB'),(0,EVH*2+64)); out.save('/tmp/outs/prev/변두리_지금과_고친뒤.png')
fr=[new6(i*10,i).convert('RGB').quantize(160) for i in range(200)]
fr[0].save('/tmp/outs/prev/변두리_흘러감.gif',save_all=True,append_images=fr[1:],duration=50,loop=0)
sheet=Image.new('RGB',(W+10,(EVH+24)*5),(24,24,28)); d=ImageDraw.Draw(sheet); F2=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',14)
for n,i in enumerate(range(0,400,40)):
    x=(n%2)*(EVW+10); y=(n//2)*(EVH+24); sheet.paste(new6(i*10,i).convert('RGB'),(x,y+22)); d.text((x+4,y+2),f'{n+1}번 칸 ({i}번째 그림)',fill=(230,230,230),font=F2)
sheet.save('/tmp/outs/prev/변두리_흘러감_10칸.png')
