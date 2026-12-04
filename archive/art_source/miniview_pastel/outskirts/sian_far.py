exec(open("/tmp/outs/prev/sian_outs_props.py").read().split("\nW=EVW*2; out=")[0])
FAR_F=FAR
FAR=[L(f'/tmp/outs/far/ofar_{c}.png') for c in 'abc']; FAR=[p.resize((480,p.height//2),Image.LANCZOS) for p in FAR]
W=EVW*2; out=Image.new('RGB',(W,EVH*6+110),(24,24,28)); d=ImageDraw.Draw(out)
old=Image.open('/tmp/outs/prev/변두리_지금과_고친뒤.png').crop((0,0,W,30+EVH*2)); out.paste(old,(0,0))
d.text((10,EVH*2+36),'고친 뒤 — 마을 변두리 한 벌(③ 먼 들판과 마을 · 1.3배)',fill=(230,230,230),font=F)
out.paste(new6(500,0).resize((W,EVH*2),Image.LANCZOS).convert('RGB'),(0,EVH*2+64))
d.text((10,EVH*4+70),'같은 겹 · 다른 장면',fill=(230,230,230),font=F)
out.paste(new6(2600,13).resize((W,EVH*2),Image.LANCZOS).convert('RGB'),(0,EVH*4+98))
out.save('/tmp/outs/prev/변두리한벌_지금과_고친뒤.png')
fr=[new6(i*10,i).convert('RGB').quantize(160) for i in range(200)]
fr[0].save('/tmp/outs/prev/변두리한벌_흘러감.gif',save_all=True,append_images=fr[1:],duration=50,loop=0)
sheet=Image.new('RGB',(W+10,(EVH+24)*5),(24,24,28)); d=ImageDraw.Draw(sheet); F2=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',14)
for n,i in enumerate(range(0,400,40)):
    x=(n%2)*(EVW+10); y=(n//2)*(EVH+24); sheet.paste(new6(i*10,i).convert('RGB'),(x,y+22)); d.text((x+4,y+2),f'{n+1}번 칸 ({i}번째 그림)',fill=(230,230,230),font=F2)
sheet.save('/tmp/outs/prev/변두리한벌_흘러감_10칸.png')
