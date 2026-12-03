import sys; sys.path.insert(0,'/tmp/props')
exec(open('/tmp/props/prev/sian_props.py').read().split("if __name__")[0])
from scale_test import build
def frame_with(PRs,H,scroll,i):
    global PR
    cv=Image.new('RGBA',(EVW,EVH)); sky(cv)
    ps=scroll*0.6; x0=-(ps%(480*8))
    for j in range(9):
        p=PRs[PORD[j%8]]; cv.alpha_composite(p,(int(x0+j*480),SURF-8-p.height))
    x0=-(scroll%(480*6))
    for j in range(8): cv.alpha_composite(T[ORD[j%6]],(int(x0+j*480),SURF-14-LINE))
    for n,k in enumerate(RUN):
        x=270-54*n; s=shadow(34); cv.alpha_composite(s,(x-17,SURF-s.height//2))
        f=sc(RF[k][(i+n*3)%10],84/208); cv.alpha_composite(f,(round(x-129*84/208),round(SURF-317*84/208)))
    m=sc(SL[i%8],60/129); cv.alpha_composite(m,(round(400-128*60/129),round(SURF-197*60/129)))
    return cv
W=EVW*2; rows=[]
for S,ST,label in ((1.3,1.3,'1.3배 (큰 나무 약 153px — 꼭대기가 화면 위로 11px 넘침)'),(1.6,1.6,'1.6배 (큰 나무 약 189px — 꼭대기가 화면 위로 47px 넘침)'),(1.3,1.6,'섞음 — 나무만 1.6배 · 덤불 · 바위 · 꽃은 1.3배')):
    t,H=build(S,ST); PRs=[p.resize((480,round(p.height/2)),Image.LANCZOS) for p in t]
    rows.append((label,[frame_with(PRs,H,s,i) for s,i in ((300,0),(1050,7))]))
out=Image.new('RGB',(W*2+10,(EVH*2+34)*3),(24,24,28)); d=ImageDraw.Draw(out)
for r,(label,frs) in enumerate(rows):
    y=r*(EVH*2+34); d.text((10,y+4),label,fill=(230,230,230),font=F)
    for c,f in enumerate(frs): out.paste(f.resize((W,EVH*2),Image.LANCZOS).convert('RGB'),(c*(W+10),y+32))
out.save('/tmp/props/prev/숲지형_크기_견줌2.png')
