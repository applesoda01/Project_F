exec(open("/tmp/sky/prev/sian_sky.py").read().split("\nif __name__")[0])
import numpy as np
CT=[L(f'/tmp/cave/out/cground_{c}.png') for c in 'abc']; CT=[t.resize((480,round(t.height/2)),Image.LANCZOS) for t in CT]
CP=[L(f'/tmp/cave/props/final/cprops_{n}.png').resize((480,142),Image.LANCZOS) for n in range(1,8)]
BGA=np.zeros((EVH,EVW,4),np.uint8); y=np.linspace(0,1,EVH)[:,None]
for c,(t,b) in enumerate(((22,40),(30,52),(42,62))): BGA[...,c]=(t+(b-t)*y).astype(np.uint8)
BGA[...,3]=255; BGI=Image.fromarray(BGA,'RGBA')
def scene(s,i,back=None):
    cv=BGI.copy()
    if back: back(cv,s)
    ps=s*0.6; j0=int(ps//480)
    for j in range(2): cv.alpha_composite(CP[PORD[(j0+j)%len(PORD)]],(int(-(ps%480)+j*480),0))
    x0=-(s%(480*6))
    for j in range(8): cv.alpha_composite(CT[ORD[j%6]],(int(x0+j*480),SURF-69))
    for n,k in enumerate(RUN):
        x=270-54*n; sh=shadow(34); cv.alpha_composite(sh,(x-17,SURF-sh.height//2))
        f=sc(RF[k][(i+n*3)%10],84/208); cv.alpha_composite(f,(round(x-129*84/208),round(SURF-317*84/208)))
    m=sc(SL[i%8],60/129); cv.alpha_composite(m,(round(400-128*60/129),round(SURF-197*60/129)))
    return cv
if __name__=='__main__':
    W=EVW*2; out=Image.new('RGB',(W,EVH*4+70),(24,24,28)); d=ImageDraw.Draw(out)
    old=Image.open('/tmp/cave/prev/동굴바닥_지금과_고친뒤.png').crop((0,0,W,30+EVH*2)); out.paste(old,(0,0))
    d.text((10,EVH*2+36),'고친 뒤 — 동굴 ⑤ 바닥 + ④ 지형지물(새) · 뒤는 임시 어두운 색',fill=(230,230,230),font=F)
    out.paste(scene(500,0).resize((W,EVH*2),Image.LANCZOS).convert('RGB'),(0,EVH*2+64)); out.save('/tmp/cave/prev/동굴_지금과_고친뒤.png')
    sheet=Image.new('RGB',(W+10,(EVH+24)*5),(24,24,28)); d=ImageDraw.Draw(sheet); F2=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',14)
    for n,i in enumerate(range(0,400,40)):
        x=(n%2)*(EVW+10); y=(n//2)*(EVH+24); sheet.paste(scene(i*10,i).convert('RGB'),(x,y+22)); d.text((x+4,y+2),f'{n+1}번 칸 ({i}번째 그림)',fill=(230,230,230),font=F2)
    sheet.save('/tmp/cave/prev/동굴_흘러감_10칸.png')
