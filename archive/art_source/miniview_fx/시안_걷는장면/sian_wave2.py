# 다음 무리의 첫 놈 — 지금(걸음의 0.54에 내려앉음) 과 고친 뒤(0.28에 내려앉음) · 일행의 타격은 걸음의 0.30 (아키의 시안 · 게임 화면이 아님)
exec(open('/tmp/walk/sian_walk.py').read().split("\nif __name__")[0])
from PIL import ImageDraw, ImageFont
AP2=AP
num=None
def scene(t, start, T):
    cam=1730
    cv=Image.new('RGBA',(EVW,EVH),(236,242,236,255))
    cv.alpha_composite(SKY,(0,0)); row(cv,MT,[0,1,2],0,cam*0.1); row(cv,FAR,ABCACB,SURF-8-FAR[0].height,cam*0.3); row(cv,PR,[p-1 for p in PROPS],0,cam*0.6)
    e=t-start; mon=None
    if e>=0:
        u=min(1.0,e/T); dy=420*u*u-490*u+70 if u<1 else 0; dx=40*(1-u); mon=(346+dx,dy,u)
    def drawm():
        x,dy,u=mon; f=MF[int(t*10)%16]; s=60/129
        if u>=1: shadow(cv,x,40)
        cv.alpha_composite(f,(round(x-128*s),round(SURF-197*s+dy)))
    if mon and mon[2]<0.5: drawm()
    row(cv,GR,ABCACB,SURF-47,cam)
    if mon and mon[2]>=0.5: drawm()
    for n,k in enumerate(KEYS):
        x=270-54*n; shadow(cv,x,34); s=84/129; cv.alpha_composite(WF[k][0],(round(x-80*s),round(SURF-197*s)))
    return cv, mon
F1=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',15); F2=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',20)
times=(0.06,0.18,0.30,0.42,0.54)
W=len(times)*(EVW+8); out=Image.new('RGB',(W,2*(EVH+56)+6),(24,24,28)); d=ImageDraw.Draw(out)
for r,(lab,start,T) in enumerate((('지금 — 다음 무리의 첫 놈이 걸음의 0.12에 튀어 올라 0.54에 내려앉음',0.12,0.42),('고친 뒤 — 걸음의 처음에 튀어 올라 0.28에 내려앉음(다음 무리의 첫 놈만)',0.0,0.28))):
    y0=r*(EVH+56+6); d.text((6,y0+4),lab,fill=(240,240,240),font=F2)
    for c,t in enumerate(times):
        cv,mon=scene(t,start,T); x0=c*(EVW+8)
        if abs(t-0.30)<1e-6 and mon:
            dd=ImageDraw.Draw(cv); mx,my=mon[0],SURF-45+mon[1]
            dd.text((mx-16,my-40),'24',fill=(250,238,190),font=F2,stroke_width=3,stroke_fill=(60,40,30))
        out.paste(cv.convert('RGB'),(x0,y0+34)); 
        tag=f'걸음의 {t:.2f}'+(' — 일행의 한 대가 닿음' if abs(t-0.30)<1e-6 else '')
        d.text((x0+4,y0+34+EVH+1),tag,fill=(255,210,120) if abs(t-0.30)<1e-6 else (200,200,200),font=F1)
out.save('/tmp/walk/다음무리_공중에서_맞음_견줌.png'); print(out.size)
