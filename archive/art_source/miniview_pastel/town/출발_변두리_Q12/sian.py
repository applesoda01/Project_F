exec(open("/tmp/outs/prev/sian_outs_props.py").read().split("\nW=EVW*2; out=")[0])
AP='/home/claude/project_f/prototype/assets/expedition_pastel/'
def h(im): return im.resize((480,round(im.height/2)),Image.LANCZOS)
SKY=L(AP+'forest_sky.webp'); SKY=SKY.resize((SKY.width//2,118),Image.LANCZOS)
MT=[L(AP+f'forest_mtn_{c}.webp').resize((480,118),Image.LANCZOS) for c in 'abc']
FAR=[h(L(AP+f'outskirts_far_{c}.webp')) for c in 'abc']
PR=[L(AP+f'outskirts_props_{n}.webp').resize((480,142),Image.LANCZOS) for n in range(1,8)]
FG={c:h(L(AP+f'forest_ground_{c}.webp')) for c in 'abc'}
TTR=h(L(AP+'town_to_trail.webp')); TGB=h(L(AP+'town_ground_b.webp')); TTG=h(L('/tmp/q12/town_to_grass.png'))
EMPTY=[Image.new('RGBA',(480,10))]*3
def scene(kind,cam=0,i=0):
    global T
    T=EMPTY; keep=RUN[:]; RUN[:]=[]; sl=globals()['SL']; globals()['SL']=[Image.new('RGBA',(4,4))]*8
    cv=new6(cam,i); RUN[:]=keep; globals()['SL']=sl
    y=SURF-47
    if kind==0:
        for j in range(-1,3): cv.alpha_composite(FG['abcacb'[j%6]],(int(j*480-cam%480),y))
    else:
        tx=TTR if kind==1 else TTG
        for j in range(-2,3):
            x=int(448+j*480-cam)
            if -480<x<EVW: cv.alpha_composite(FG['abcacb'[j%6]] if j>=0 else tx if j==-1 else TGB,(x,y))
    for n,k in enumerate(RUN):
        x=270-54*n; sh=shadow(34); cv.alpha_composite(sh,(x-17,SURF-sh.height//2))
        f=sc(RF[k][(i+n*3)%10],84/208); cv.alpha_composite(f,(round(x-129*84/208),round(SURF-317*84/208)))
    for q,mx in enumerate((346,412)):
        sh=shadow(40); cv.alpha_composite(sh,(mx-20,SURF-sh.height//2)); m=sc(SL[(i+q*3)%8],60/129); cv.alpha_composite(m,(round(mx-128*60/129),round(SURF-197*60/129)))
    return cv
W=EVW*2; out=Image.new('RGB',(W,(EVH*2+34)*3),(24,24,28)); d=ImageDraw.Draw(out)
for n,lab in enumerate(('가. 지금(5-48대로 지은 것) — 돌길 → 흙길 → 풀밭','나. 뺌(유키의 안) — 풀밭만','다. 돌길 → 풀밭으로 바로(넘어가는 타일을 새로)')):
    y=n*(EVH*2+34); d.text((10,y+4),'마을 변두리(새 의뢰서 · 땅이 흐르지 않음) — '+lab,fill=(230,230,230),font=F)
    out.paste(scene((1,0,2)[n]).resize((W,EVH*2),Image.LANCZOS).convert('RGB'),(0,y+32))
out.save('/tmp/q12/변두리_출발_셋_견줌.png')
