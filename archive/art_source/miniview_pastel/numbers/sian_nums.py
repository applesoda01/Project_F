exec(open("/tmp/sky/prev/sian_sky.py").read().split("\nif __name__")[0])
import json, numpy as np, math
from PIL import ImageFont
D='/tmp/nums/'; J=json.load(open(D+'num_glyphs.json'))
CS=L(D+'num_cream.png'); KS=L(D+'num_crit.png'); PL=L(D+'num_plus.png'); BA=L(D+'burst_a.png')
MB=ImageFont.truetype(D+'MaruBuri-Bold.ttf',14); MB18=ImageFont.truetype(D+'MaruBuri-Bold.ttf',18)
def tint(im,col):
    a=np.asarray(im).astype(float); base=np.array([250,238,190.])
    a[...,:3]=np.clip(a[...,:3]*np.array(col)/base,0,255); return Image.fromarray(a.astype('uint8'),'RGBA')
def glyphs(txt,sheet,key,h,col=None,plus=False):
    ims=[]
    if plus: ims.append(PL.resize((h,h),Image.LANCZOS))
    for ch in txt:
        x,w=J[key]['x'][int(ch)]; g=sheet.crop((x,0,x+w,J[key]['h'])); g=g.resize((max(1,round(w*h/J[key]['h'])),h),Image.LANCZOS)
        ims.append(tint(g,col) if col else g)
    W=sum(i.width for i in ims)-(len(ims)-1)*1; out=Image.new('RGBA',(W,h)); x=0
    for i in ims: out.alpha_composite(i,(x,0)); x+=i.width-1
    return out
def put(cv,im,cx,cy): cv.alpha_composite(im,(round(cx-im.width/2),round(cy-im.height/2)))
def old_num(cv,txt,cx,cy,col):
    d=ImageDraw.Draw(cv); d.text((cx,cy),txt,font=MB,fill=col,anchor='mm',stroke_width=2,stroke_fill='#120a06')
def old_crit(cv,txt,cx,cy):
    d=ImageDraw.Draw(cv); tw=d.textlength(txt,font=MB18); rx=max(19,tw/2+10); ry=15; N=11
    pts=[(cx+math.cos(-math.pi/2+i*math.pi/N)*rx*(0.72 if i%2 else 1.08), cy+math.sin(-math.pi/2+i*math.pi/N)*ry*(0.72 if i%2 else 1.08)) for i in range(N*2)]
    d.polygon(pts,fill='#fff3b0',outline='#2e1a0c',width=2); d.text((cx,cy+1),txt,font=MB18,fill='#c0281c',anchor='mm',stroke_width=1,stroke_fill='#fff8dc')
def frame(new):
    cv=new6(500,0)
    pos={'slime':(400,SURF-62),'front':(270,SURF-92),'cleric':(108,SURF-92)}
    if new:
        put(cv,glyphs('24',CS,'cream',16),pos['slime'][0]-26,pos['slime'][1]-6)
        b=BA.resize((64,47),Image.LANCZOS); put(cv,b,pos['slime'][0]+18,pos['slime'][1]-24); put(cv,glyphs('38',KS,'crit',19),pos['slime'][0]+18,pos['slime'][1]-24)
        put(cv,glyphs('7',CS,'cream',16,col=(255,120,100)),*pos['front'])
        put(cv,glyphs('12',CS,'cream',16,col=(150,240,165),plus=True),*pos['cleric'])
    else:
        old_num(cv,'24',pos['slime'][0]-26,pos['slime'][1]-6,'#fff1c2'); old_crit(cv,'38',pos['slime'][0]+18,pos['slime'][1]-24)
        old_num(cv,'7',*pos['front'],'#ff6b5b'); old_num(cv,'+12',*pos['cleric'],'#9dffb0')
    return cv
W=EVW*2; out=Image.new('RGB',(W,EVH*4+70),(24,24,28)); d=ImageDraw.Draw(out)
d.text((10,4),'지금 보이는 것 — 글꼴 숫자 · 코드로 그린 말풍선',fill=(230,230,230),font=F); out.paste(frame(False).resize((W,EVH*2),Image.LANCZOS).convert('RGB'),(0,30))
d.text((10,EVH*2+36),'고친 뒤 — GPT 숫자(크림 · 산호 · 민트는 색만 입힘) · 치명타 숫자 · 터지는 말풍선',fill=(230,230,230),font=F); out.paste(frame(True).resize((W,EVH*2),Image.LANCZOS).convert('RGB'),(0,EVH*2+64))
out.save('/tmp/nums/prev/숫자_지금과_고친뒤.png')
z=Image.new('RGB',(2*300+10,2*130),(24,24,28))
for c,new in enumerate((False,True)):
    f=frame(new).crop((60,SURF-120,480,SURF-50)).resize((300,50*1),Image.LANCZOS)
    z.paste(frame(new).crop((60,0,480,SURF-30)).resize((300,int((SURF-30)*300/420)),Image.NEAREST).convert('RGB'),(c*310,0))
z.save('/tmp/nums/prev/숫자_확대.png')
