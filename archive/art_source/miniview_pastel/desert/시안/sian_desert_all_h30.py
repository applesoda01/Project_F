exec(open("/tmp/desert/prev/sian_desert_far.py").read().split("\nW=EVW*2; out=")[0])
MT=[L(f'/tmp/desert/mtn/h30/dmtn_{c}.png').resize((480,118),Image.LANCZOS) for c in 'abc']
W=EVW*2; out=Image.new('RGB',(W,EVH*4+70),(24,24,28)); d=ImageDraw.Draw(out)
d.text((10,4),'사막(탐사) — 지금(픽셀)',fill=(230,230,230),font=F); out.paste(olddesert().resize((W,EVH*2),Image.NEAREST).convert('RGB'),(0,30))
d.text((10,EVH*2+36),'고친 뒤 — 사막 한 벌(① 숲 하늘 · ② 먼 바위산(3할 옅게) · ③ 먼 모래 언덕 · ④ 지형지물 · ⑤ 모래)',fill=(230,230,230),font=F)
out.paste(new6(500,0).resize((W,EVH*2),Image.LANCZOS).convert('RGB'),(0,EVH*2+64)); out.save('/tmp/desert/prev/사막한벌_지금과_고친뒤.png')
fr=[new6(i*10,i).convert('RGB').quantize(160) for i in range(400)]
fr[0].save('/tmp/desert/prev/사막한벌_흘러감.gif',save_all=True,append_images=fr[1:],duration=50,loop=0)
sheet=Image.new('RGB',(W+10,(EVH+24)*5),(24,24,28)); d=ImageDraw.Draw(sheet); F2=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',14)
for n,i in enumerate(range(0,400,40)):
    x=(n%2)*(EVW+10); y=(n//2)*(EVH+24); sheet.paste(new6(i*10,i).convert('RGB'),(x,y+22)); d.text((x+4,y+2),f'사막 {n+1}번 칸',fill=(230,230,230),font=F2)
sheet.save('/tmp/desert/prev/사막한벌_흘러감_10칸.png')
# 이음 확대(2배 원본 · 타일 a|b|c|a)
from PIL import Image as I
z=I.new('RGBA',(960*4,236),(205,228,240,255))
for j,c in enumerate('abca'): z.alpha_composite(I.open(f'/tmp/desert/mtn/h30/dmtn_{c}.png'),(j*960,0))
z=z.convert('RGB'); crops=[z.crop((x-200,0,x+200,236)) for x in (960,1920,2880)]
zz=I.new('RGB',(1220,236),(24,24,28)); [zz.paste(c,(k*410,0)) for k,c in enumerate(crops)]; zz.save('/tmp/desert/mtn/이음_확대.png')
