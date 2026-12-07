from PIL import Image, ImageDraw, ImageFont
import sys
O='/tmp/bfac/out/'; F='/tmp/bfac/final/'
FONT='/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
def font(n): return ImageFont.truetype(FONT, n)
def side(imgs, labels, out, scale=1.0, hh=70, fs=40, gap=16):
    ims=[Image.open(i).convert('RGB') for i in imgs]
    if scale!=1: ims=[im.resize((int(im.width*scale), int(im.height*scale)), Image.LANCZOS) for im in ims]
    W=sum(im.width for im in ims)+gap*(len(ims)-1); H=max(im.height for im in ims)+hh
    c=Image.new('RGB',(W,H),(40,28,18)); d=ImageDraw.Draw(c); x=0
    for im,l in zip(ims,labels):
        c.paste(im,(x,hh)); d.text((x+20,(hh-fs)//2-4),l,font=font(fs),fill=(255,236,190)); x+=im.width+gap
    c.save(out); print(out, c.size)
def crop(i, box): return Image.open(i).convert('RGB').crop(box)
def side_crops(items, out, box, scale=1.5, hh=60, fs=30, gap=12):
    ims=[crop(i,box) for i,_ in items]; ims=[im.resize((int(im.width*scale), int(im.height*scale)), Image.LANCZOS) for im in ims]
    W=sum(im.width for im in ims)+gap*(len(ims)-1); H=ims[0].height+hh
    c=Image.new('RGB',(W,H),(40,28,18)); d=ImageDraw.Draw(c); x=0
    for im,(_,l) in zip(ims,items):
        c.paste(im,(x,hh)); d.text((x+14,(hh-fs)//2-4),l,font=font(fs),fill=(255,236,190)); x+=im.width+gap
    c.save(out); print(out, c.size)
which=sys.argv[1]
if which in ('1','all'):
    side([O+'now_1920.png',O+'after_1920.png'],['지금','고친 뒤 — ① 잠긴 칸 ② 운영 중 줄 ③ 머리 줄 ④ 고른 설비 칸'],F+'01_now_after_1920.png')
if which in ('2','all'):
    side_crops([(O+'after_1920.png','② 평소 — 「업그레이드: …」만'),(O+'after_hover_run_1920.png','② 줄에 마우스를 올림 — 설명이 보임')],F+'02_hover_run_1920.png',(1050,330,1680,600),scale=1.2)
    side_crops([(O+'after_1920.png','④ 평소 — 한 줄'),(O+'after_hover_fi_1920.png','④ 마우스를 올림 — 지금의 두 줄')],F+'03_hover_fi_1920.png',(270,700,930,880),scale=1.3)
    side([O+'now_1280.png',O+'after_1280.png'],['지금 (1280)','고친 뒤 (1280)'],F+'04_now_after_1280.png',hh=56,fs=30)
    from PIL import Image
    for n in ['now_1920','after_1920','after_hover_run_1920','after_hover_fi_1920','now_1280','after_1280']:
        Image.open(O+n+'.png').save(F+'s_'+n+'.png')
