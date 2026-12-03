exec(open('/tmp/mtn/prev/sian_mtn.py').read().split("\nif __name__")[0])
AP='/home/claude/project_f/prototype/assets/expedition_pastel/'
MT=[L(AP+f'forest_mtn_{c}.webp') for c in 'abc']; MT=[p.resize((480,118),Image.LANCZOS) for p in MT]
SKY=L('/tmp/sky/fsky.png'); SKY=SKY.resize((SKY.width//2,118),Image.LANCZOS)
def new6(scroll,i,t=None):
    t=i*0.05 if t is None else t
    cv=Image.new('RGBA',(EVW,EVH),(236,242,236,255))
    ss=t*6; sw=SKY.width
    for j in range(3): cv.alpha_composite(SKY,(int(-(ss%sw)+j*sw),0))
    ms=scroll*0.1; j0=int(ms//480)
    for j in range(2): cv.alpha_composite(MT[(j0+j)%3],(int(-(ms%480)+j*480),0))
    fs=scroll*0.3; j0=int(fs//480)
    for j in range(2): p=FAR[FORD[(j0+j)%6]]; cv.alpha_composite(p,(int(-(fs%480)+j*480),SURF-8-p.height))
    ps=scroll*0.6; j0=int(ps//480)
    for j in range(2): cv.alpha_composite(PR[PORD[(j0+j)%len(PORD)]],(int(-(ps%480)+j*480),0))
    x0=-(scroll%(480*6))
    for j in range(8): cv.alpha_composite(T[ORD[j%6]],(int(x0+j*480),SURF-14-LINE))
    for n,k in enumerate(RUN):
        x=270-54*n; s=shadow(34); cv.alpha_composite(s,(x-17,SURF-s.height//2))
        f=sc(RF[k][(i+n*3)%10],84/208); cv.alpha_composite(f,(round(x-129*84/208),round(SURF-317*84/208)))
    s=shadow(40); cv.alpha_composite(s,(400-20,SURF-s.height//2))
    m=sc(SL[i%8],60/129); cv.alpha_composite(m,(round(400-128*60/129),round(SURF-197*60/129)))
    return cv
if __name__=='__main__':
    W=EVW*2; out=Image.new('RGB',(W,EVH*4+70),(24,24,28)); d=ImageDraw.Draw(out)
    d.text((10,4),'지금 보이는 것',fill=(230,230,230),font=F); out.paste(old_frame(0).resize((W,EVH*2),Image.NEAREST).convert('RGB'),(0,30))
    d.text((10,EVH*2+36),'고친 뒤 — 숲 한 벌(① 하늘 ② 먼 산 ③ 먼 숲 ④ 지형지물 ⑤ 바닥)',fill=(230,230,230),font=F)
    out.paste(new6(500,0).resize((W,EVH*2),Image.LANCZOS).convert('RGB'),(0,EVH*2+64)); out.save('/tmp/sky/prev/숲한벌_지금과_고친뒤.png')
    fr=[new6(i*10,i).convert('RGB').quantize(160) for i in range(200)]
    fr[0].save('/tmp/sky/prev/숲한벌_흘러감.gif',save_all=True,append_images=fr[1:],duration=50,loop=0)
    sheet=Image.new('RGB',(W+10,(EVH+24)*5),(24,24,28)); d=ImageDraw.Draw(sheet); F2=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',14)
    for n,i in enumerate(range(0,200,20)):
        x=(n%2)*(EVW+10); y=(n//2)*(EVH+24); sheet.paste(new6(i*10,i).convert('RGB'),(x,y+22)); d.text((x+4,y+2),f'{n+1}번 칸 ({i}번째 그림)',fill=(230,230,230),font=F2)
    sheet.save('/tmp/sky/prev/숲한벌_흘러감_10칸.png')
