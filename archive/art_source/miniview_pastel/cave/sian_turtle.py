exec(open("/tmp/cave/prev/sian_cave_full.py").read().split("\nW=EVW*2; out=")[0])
from PIL import ImageEnhance
import json
J=json.load(open(A+'expedition_sd/mon_oldturtle_attack.json'))
im=L(A+'expedition_sd/mon_oldturtle_attack.webp'); fw=J.get('fw') or J.get('frameW') or im.width//J.get('cols',8); fh=J.get('fh') or J.get('frameH') or im.height
TT=im.crop((0,0,fw,fh))
def boss_scene(dark):
    global SL
    keep=SL; SL=[Image.new('RGBA',(4,4))]*8
    b=scene(500,0,back); SL=keep
    if dark:
        rgb=ImageEnhance.Brightness(b.convert('RGB')).enhance(0.75); b=Image.blend(rgb,Image.new('RGB',rgb.size,(70,60,120)),0.0875).convert('RGBA')
        for n,k in enumerate(RUN):
            x=270-54*n; f=sc(RF[k][(n*3)%10],84/208); b.alpha_composite(f,(round(x-129*84/208),round(SURF-317*84/208)))
    t=sc(TT,110/fh); b.alpha_composite(t,(400-t.width//2,SURF-t.height+4))
    return b
W=EVW*2; out=Image.new('RGB',(W,(EVH*2+34)*2),(24,24,28)); d=ImageDraw.Draw(out)
for r,(dk,label) in enumerate(((False,'가 — 그대로(동굴의 어둠만)'),(True,'나 — 유적 보스 칸처럼 더 어둡게(−25% · 보랏빛)'))):
    y=r*(EVH*2+34); d.text((10,y+4),label+' — 천 년 거북 보스 칸',fill=(230,230,230),font=F)
    out.paste(boss_scene(dk).resize((W,EVH*2),Image.LANCZOS).convert('RGB'),(0,y+32))
out.save('/tmp/cave/prev/동굴_보스칸_밝기_견줌.png')
