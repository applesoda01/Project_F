exec(open("/tmp/water/prev/sian_water_ground.py").read().split("\nW=EVW*2; out=")[0])
PR=[L(f'/tmp/water/props/final/wprops_{n}.png').resize((480,142),Image.LANCZOS) for n in range(1,8)]
W=EVW*2; out=Image.new('RGB',(W,EVH*4+70),(24,24,28)); d=ImageDraw.Draw(out)
old=Image.open('/tmp/water/prev/물가바닥_지금과_고친뒤.png').crop((0,0,W,30+EVH*2)); out.paste(old,(0,0))
d.text((10,EVH*2+36),'고친 뒤 — 물가 ⑤ 강둑 + ④ 지형지물(새) · ①②③은 숲 것(③은 다음에 물낯)',fill=(230,230,230),font=F)
out.paste(new6(500,0).resize((W,EVH*2),Image.LANCZOS).convert('RGB'),(0,EVH*2+64)); out.save('/tmp/water/prev/물가_지금과_고친뒤.png')
sheet=Image.new('RGB',(W+10,(EVH+24)*5),(24,24,28)); d=ImageDraw.Draw(sheet); F2=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',14)
for n,i in enumerate(range(0,400,40)):
    x=(n%2)*(EVW+10); y=(n//2)*(EVH+24); sheet.paste(new6(i*10,i).convert('RGB'),(x,y+22)); d.text((x+4,y+2),f'{n+1}번 칸 ({i}번째 그림)',fill=(230,230,230),font=F2)
sheet.save('/tmp/water/prev/물가_흘러감_10칸.png')
