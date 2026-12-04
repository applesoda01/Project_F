exec(open("/tmp/sky/prev/sian_sky.py").read().split("\nif __name__")[0])
import os
AP='/home/claude/project_f/prototype/assets/expedition_pastel/'
SKY=L(AP+'forest_sky.webp'); SKY=SKY.resize((SKY.width//2,118),Image.LANCZOS)
OF=[L(AP+f'outskirts_far_{c}.webp') for c in 'abc']; OF=[p.resize((480,p.height//2),Image.LANCZOS) for p in OF]
GP=[L(f'/tmp/grass/final/gprops_{n}.png').resize((480,142),Image.LANCZOS) for n in range(1,8)]
TP=[L(AP+f'trail_props_{n}.webp').resize((480,142),Image.LANCZOS) for n in range(1,8)]
FG=[L(AP+f'forest_ground_{c}.webp') for c in 'abc']; FG=[t.resize((480,round(t.height/2)),Image.LANCZOS) for t in FG]
TG=[L(AP+f'trail_ground_{c}.webp') for c in 'abc']; TG=[t.resize((480,round(t.height/2)),Image.LANCZOS) for t in TG]
FAR=OF
def old(kind):
    cv=Image.new('RGBA',(EVW,EVH),(27,35,31,255))
    props={'grass':[('o_oak',20),('o_bush',120),('o_flowers',200),('o_rock',300),('o_log',380),('o_bush',470)],'road':[('o_fence',20),('o_lamp',120),('o_oak',200),('o_fence',300),('o_bush',380),('o_lamp',480)]}[kind]
    for n,x in props:
        p=alpha(sc(L(A+'expedition/'+n+'.png'),0.8),0.45); cv.alpha_composite(p,(x-60,SURF+2-p.height))
    TOP=[L(A+f'expedition/grass_{c}.png') for c in 'abc']; LOW=[L(A+'expedition/'+f) for f in sorted(os.listdir(A+'expedition')) if f.startswith('dirt_')] or [Image.new('RGBA',(32,32),(90,60,40,255))]
    for k in range(16): cv.alpha_composite(LOW[(k*7919)%len(LOW)],(k*32,SURF+28))
    for k in range(16): cv.alpha_composite(TOP[((k*7919)%97)%3],(k*32,SURF-16))
    for n,k in enumerate(RUN):
        x=270-54*n; f=sc(RF[k][(n*3)%10],84/208); cv.alpha_composite(f,(round(x-129*84/208),round(SURF-317*84/208)))
    return cv
W=EVW*2; out=Image.new('RGB',(W,(EVH*2+34)*4),(24,24,28)); d=ImageDraw.Draw(out)
rows=[('풀밭(사냥·채집) — 지금',old('grass')),]
T,PR=FG,GP; rows.append(('풀밭 — 고친 뒤(먼 들판 · 받은 조각으로 놓은 지형지물 · 숲 바닥)',new6(500,0)))
rows.append(('길(호위·구호) — 지금(앞 여섯 칸 마을 돌바닥은 생략)',old('road')))
T,PR=TG,TP; rows.append(('길 — 고친 뒤(먼 들판 · 오솔길의 지형지물과 흙길)',new6(500,0)))
for r,(label,im) in enumerate(rows):
    y=r*(EVH*2+34); d.text((10,y+4),label,fill=(230,230,230),font=F); out.paste(im.resize((W,EVH*2),Image.LANCZOS if r%2 else Image.NEAREST).convert('RGB'),(0,y+32))
out.save('/tmp/grass/prev/풀밭_길_지금과_고친뒤.png')
T,PR=FG,GP
sheet=Image.new('RGB',(W+10,(EVH+24)*5),(24,24,28)); d=ImageDraw.Draw(sheet); F2=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',14)
for n,i in enumerate(range(0,400,40)):
    x=(n%2)*(EVW+10); y=(n//2)*(EVH+24); sheet.paste(new6(i*10,i).convert('RGB'),(x,y+22)); d.text((x+4,y+2),f'풀밭 {n+1}번 칸',fill=(230,230,230),font=F2)
sheet.save('/tmp/grass/prev/풀밭_흘러감_10칸.png')
