exec(open("/tmp/grass/prev/sian_grass_road.py").read().split("\nW=EVW*2; out=")[0])
DG=[L(f'/tmp/desert/out/dground_{c}.png') for c in 'abc']; DG=[t.resize((480,round(t.height/2)),Image.LANCZOS) for t in DG]
T=DG; LINE=55; PR=[Image.new('RGBA',(480,142))]*7; FAR=[Image.new('RGBA',(480,10))]*3; MT=[Image.new('RGBA',(480,10))]*3
def olddesert():
    cv=Image.new('RGBA',(EVW,EVH),(27,35,31,255))
    TOP=[L(A+'expedition/'+f) for f in sorted(os.listdir(A+'expedition')) if f.startswith('desert_') and f.endswith('.png')][:3] or [Image.new('RGBA',(32,32),(220,190,120,255))]
    for k in range(16): cv.alpha_composite(TOP[((k*7919)%97)%len(TOP)],(k*32,SURF-16))
    for n,k in enumerate(RUN):
        x=270-54*n; f=sc(RF[k][(n*3)%10],84/208); cv.alpha_composite(f,(round(x-129*84/208),round(SURF-317*84/208)))
    return cv
W=EVW*2; out=Image.new('RGB',(W,EVH*4+70),(24,24,28)); d=ImageDraw.Draw(out)
d.text((10,4),'사막(탐사) — 지금(픽셀)',fill=(230,230,230),font=F); out.paste(olddesert().resize((W,EVH*2),Image.NEAREST).convert('RGB'),(0,30))
d.text((10,EVH*2+36),'고친 뒤 — 사막 ⑤ 모래(새) · 하늘만(②③④는 아직)',fill=(230,230,230),font=F); out.paste(new6(500,0).resize((W,EVH*2),Image.LANCZOS).convert('RGB'),(0,EVH*2+64))
out.save('/tmp/desert/prev/사막바닥_지금과_고친뒤.png')
