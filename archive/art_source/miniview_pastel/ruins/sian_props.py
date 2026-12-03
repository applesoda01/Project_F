exec(open("/tmp/ruins/prev/sian_ruins_ground.py").read().split("\nW=EVW*2; out=")[0])
RP=[L(f'/tmp/ruins/props/final/rprops_{n}.png').resize((480,142),Image.LANCZOS) for n in range(1,8)]
T,PR=RT,RP
W=EVW*2; out=Image.new('RGB',(W,EVH*4+70),(24,24,28)); d=ImageDraw.Draw(out)
old=Image.open('/tmp/ruins/prev/유적바닥_지금과_고친뒤.png').crop((0,0,W,30+EVH*2)); out.paste(old,(0,0))
d.text((10,EVH*2+36),'고친 뒤 — 유적 ⑤ 바닥 + ④ 지형지물(새) · ①②③은 숲 것',fill=(230,230,230),font=F)
out.paste(new6(500,0).resize((W,EVH*2),Image.LANCZOS).convert('RGB'),(0,EVH*2+64)); out.save('/tmp/ruins/prev/유적_지금과_고친뒤.png')
fr=[new6(i*10,i).convert('RGB').quantize(160) for i in range(200)]
fr[0].save('/tmp/ruins/prev/유적_흘러감.gif',save_all=True,append_images=fr[1:],duration=50,loop=0)
sheet=Image.new('RGB',(W+10,(EVH+24)*5),(24,24,28)); d=ImageDraw.Draw(sheet); F2=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',14)
for n,i in enumerate(range(0,200,20)):
    x=(n%2)*(EVW+10); y=(n//2)*(EVH+24); sheet.paste(new6(i*10,i).convert('RGB'),(x,y+22)); d.text((x+4,y+2),f'{n+1}번 칸 ({i}번째 그림)',fill=(230,230,230),font=F2)
sheet.save('/tmp/ruins/prev/유적_흘러감_10칸.png')
