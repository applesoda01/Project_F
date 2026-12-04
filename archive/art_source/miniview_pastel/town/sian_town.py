exec(open("/tmp/grass/prev/sian_grass_road.py").read().split("\nW=EVW*2; out=")[0])
TW=[L(f'/tmp/town/out/twground_{c}.png') for c in 'abc']; TW=[t.resize((480,round(t.height/2)),Image.LANCZOS) for t in TW]
TNP=[L(f'/tmp/town/props/final/tnprops_{n}.png').resize((480,142),Image.LANCZOS) for n in range(1,8)]
T,PR=TW,TNP
def oldtown():
    cv=Image.new('RGBA',(EVW,EVH),(27,35,31,255))
    TOP=[L(A+'expedition/'+f) for f in sorted(os.listdir(A+'expedition')) if f.startswith('town_') and f[5:6] in 'abc' and f.endswith('.png')][:3]
    for k in range(16): cv.alpha_composite(TOP[((k*7919)%97)%len(TOP)],(k*32,SURF-16))
    for n,k in enumerate(RUN):
        x=270-54*n; f=sc(RF[k][(n*3)%10],84/208); cv.alpha_composite(f,(round(x-129*84/208),round(SURF-317*84/208)))
    return cv
W=EVW*2; out=Image.new('RGB',(W,EVH*4+70),(24,24,28)); d=ImageDraw.Draw(out)
d.text((10,4),'마을(조사) — 지금(픽셀 돌바닥 · 지형지물은 마을 묶음)',fill=(230,230,230),font=F); out.paste(oldtown().resize((W,EVH*2),Image.NEAREST).convert('RGB'),(0,30))
d.text((10,EVH*2+36),'고친 뒤 — 마을 ④⑤(새) · ③ 먼 들판(임시 — 마을 ③은 다음)',fill=(230,230,230),font=F); out.paste(new6(500,0).resize((W,EVH*2),Image.LANCZOS).convert('RGB'),(0,EVH*2+64))
out.save('/tmp/town/prev/마을_지금과_고친뒤.png')
sheet=Image.new('RGB',(W+10,(EVH+24)*5),(24,24,28)); d=ImageDraw.Draw(sheet); F2=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',14)
for n,i in enumerate(range(0,400,40)):
    x=(n%2)*(EVW+10); y=(n//2)*(EVH+24); sheet.paste(new6(i*10,i).convert('RGB'),(x,y+22)); d.text((x+4,y+2),f'마을 {n+1}번 칸',fill=(230,230,230),font=F2)
sheet.save('/tmp/town/prev/마을_흘러감_10칸.png')
