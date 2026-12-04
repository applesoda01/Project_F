exec(open("/tmp/grass/prev/sian_grass_road.py").read().split("\nW=EVW*2; out=")[0])
TW=[L(f'/tmp/town/out/twground_{c}.png') for c in 'abc']; TW=[t.resize((480,round(t.height/2)),Image.LANCZOS) for t in TW]
TX=L('/tmp/town/out/town_to_trail.png'); TX=TX.resize((480,round(TX.height/2)),Image.LANCZOS)
SEQ=[TW[1],TX]+[TG[i%3] for i in (0,1,2,0,2,1)]*3
OFF=-480-32   # 넘어가는 칸의 경계(화면 약 240px)가 길의 208px에 오게
def road(scroll,i):
    global T,PR
    T,PR=[Image.new('RGBA',(480,10))]*3,TP
    cv=new6(scroll,i)   # ① ② ③ ④ 와 배우(바닥은 비워 둠)
    base=Image.new('RGBA',(EVW,EVH)); 
    for j in range(len(SEQ)):
        x=int(OFF-scroll+j*480)
        if -480<x<EVW: base.alpha_composite(SEQ[j],(x,SURF-14-LINE))
    # 바닥을 배우 아래에: 배우 없이 다시 그림
    keep=RUN[:]; globals()['RUN'][:]=[]; sl=SL; globals()['SL']=[Image.new('RGBA',(4,4))]*8
    bg=new6(scroll,i); globals()['RUN'][:]=keep; globals()['SL']=sl
    bg.alpha_composite(base)
    for n,k in enumerate(RUN):
        x=270-54*n; sh=shadow(34); bg.alpha_composite(sh,(x-17,SURF-sh.height//2))
        f=sc(RF[k][(i+n*3)%10],84/208); bg.alpha_composite(f,(round(x-129*84/208),round(SURF-317*84/208)))
    return bg
W=EVW*2; sheet=Image.new('RGB',(W+10,(EVH+24)*3),(24,24,28)); d=ImageDraw.Draw(sheet); F2=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',14)
for n,s in enumerate((0,60,120,200,300,450)):
    x=(n%2)*(EVW+10); y=(n//2)*(EVH+24); sheet.paste(road(s,n*7).convert('RGB'),(x,y+22)); d.text((x+4,y+2),f'길 — 출발 {n+1}번 칸(흐른 거리 {s}px)',fill=(230,230,230),font=F2)
sheet.save('/tmp/town/prev/길_마을출발_6칸.png')
