exec(open("/tmp/cave/prev/sian_cave_props.py").read().split("\nif __name__")[0])
WALL=L('/tmp/cave/wall/fwall.png'); WALL=WALL.resize((WALL.width//2,EVH),Image.LANCZOS)
CF=[L(f'/tmp/cave/far/s1.0/cfar_{c}.png') for c in 'abc']; CF=[p.resize((480,p.height//2),Image.LANCZOS) for p in CF]
def back(cv,s):
    ws=s*0.05; w=WALL.width
    for j in range(3): cv.alpha_composite(WALL,(int(-(ws%w)+j*w),0))
    fs=s*0.3; j0=int(fs//480)
    for j in range(2): p=CF[FORD[(j0+j)%6]]; cv.alpha_composite(p,(int(-(fs%480)+j*480),SURF-8-p.height))
W=EVW*2; out=Image.new('RGB',(W,EVH*6+110),(24,24,28)); d=ImageDraw.Draw(out)
old=Image.open('/tmp/cave/prev/동굴바닥_지금과_고친뒤.png').crop((0,0,W,30+EVH*2)); out.paste(old,(0,0))
d.text((10,EVH*2+36),'고친 뒤 — 동굴 한 벌(① 안벽 · ③ 먼 동굴 1.0배 · ④ · ⑤)',fill=(230,230,230),font=F)
out.paste(scene(500,0,back).resize((W,EVH*2),Image.LANCZOS).convert('RGB'),(0,EVH*2+64))
d.text((10,EVH*4+70),'같은 겹 · 다른 장면',fill=(230,230,230),font=F)
out.paste(scene(1300,9,back).resize((W,EVH*2),Image.LANCZOS).convert('RGB'),(0,EVH*4+98))
out.save('/tmp/cave/prev/동굴한벌_지금과_고친뒤.png')
fr=[scene(i*10,i,back).convert('RGB').quantize(160) for i in range(200)]
fr[0].save('/tmp/cave/prev/동굴한벌_흘러감.gif',save_all=True,append_images=fr[1:],duration=50,loop=0)
sheet=Image.new('RGB',(W+10,(EVH+24)*5),(24,24,28)); d=ImageDraw.Draw(sheet); F2=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',14)
for n,i in enumerate(range(0,400,40)):
    x=(n%2)*(EVW+10); y=(n//2)*(EVH+24); sheet.paste(scene(i*10,i,back).convert('RGB'),(x,y+22)); d.text((x+4,y+2),f'{n+1}번 칸 ({i}번째 그림)',fill=(230,230,230),font=F2)
sheet.save('/tmp/cave/prev/동굴한벌_흘러감_10칸.png')
