exec(open('/tmp/props/prev/sian_props.py').read().split("if __name__")[0])
PR=[L(f'/tmp/props/final/fprops_{n}.png') for n in range(1,8)]; PR=[p.resize((480,142),Image.LANCZOS) for p in PR]
PORD=[0,3,1,4,2,5,6,1,3,0,6,2,4,5]
def new3(scroll,i):
    cv=Image.new('RGBA',(EVW,EVH)); sky(cv)
    ps=scroll*0.6; L_=480*len(PORD); x0=-(ps%L_); j0=int(ps//480)
    for j in range(2):
        jj=j0+j; cv.alpha_composite(PR[PORD[jj%len(PORD)]],(int(-(ps%480)+j*480),0))
    x0=-(scroll%(480*6))
    for j in range(8): cv.alpha_composite(T[ORD[j%6]],(int(x0+j*480),SURF-14-LINE))
    for n,k in enumerate(RUN):
        x=270-54*n; s=shadow(34); cv.alpha_composite(s,(x-17,SURF-s.height//2))
        f=sc(RF[k][(i+n*3)%10],84/208); cv.alpha_composite(f,(round(x-129*84/208),round(SURF-317*84/208)))
    s=shadow(40); cv.alpha_composite(s,(400-20,SURF-s.height//2))
    m=sc(SL[i%8],60/129); cv.alpha_composite(m,(round(400-128*60/129),round(SURF-197*60/129)))
    return cv
fr=[new3(i*10,i).convert('RGB').quantize(128) for i in range(240)]
fr[0].save('/tmp/props/prev/숲지형_섞음_흘러감.gif',save_all=True,append_images=fr[1:],duration=50,loop=0)
W=EVW*2; sheet=Image.new('RGB',(W+10,(EVH+24)*5),(24,24,28)); d=ImageDraw.Draw(sheet); F2=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',14)
for n,i in enumerate(range(0,240,24)):
    x=(n%2)*(EVW+10); y=(n//2)*(EVH+24); sheet.paste(new3(i*10,i).convert('RGB'),(x,y+22)); d.text((x+4,y+2),f'{n+1}번 칸 ({i}번째 그림)',fill=(230,230,230),font=F2)
sheet.save('/tmp/props/prev/숲지형_섞음_10칸.png')
