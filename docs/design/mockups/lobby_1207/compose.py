from PIL import Image, ImageDraw, ImageFont
import sys
O='/tmp/lobby/out/'; F='/tmp/lobby/final/'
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
    side([O+'now_1920.png',O+'after_b_1920.png'],['지금','고친 뒤 — 이름표 꼴 ㉡(작은 그림) · ② ~ ⑥'],F+'01_now_after_1920.png')
if which in ('2','all'):
    side_crops([(O+'now_1920.png','지금'),(O+'after_a_1920.png','㉠ 색'),(O+'after_b_1920.png','㉡ 작은 그림(도형)'),(O+'after_c_1920.png','㉢ 점')],F+'02_plate_forms_1920.png',(740,440,1500,960),scale=1.0)
    side([O+'now_1280.png',O+'after_b_1280.png'],['지금 (1280)','고친 뒤 (1280 · ㉡)'],F+'03_now_after_1280.png',hh=56,fs=30)
    side([O+'after_a_1280.png',O+'after_c_1280.png'],['고친 뒤 (1280 · ㉠ 색)','고친 뒤 (1280 · ㉢ 점)'],F+'04_after_a_c_1280.png',hh=56,fs=30)
    side_crops([(O+'after_b_1920.png','평소 — 이름과 꼴만'),(O+'after_b_hover_1920.png','마우스를 올림 — 등급 · Lv(지금의 명찰)')],F+'05_hover_1920.png',(1050,520,1500,720),scale=1.6)
    for n in ['now_1920','after_a_1920','after_b_1920','after_c_1920','after_b_hover_1920','now_1280','after_a_1280','after_b_1280','after_c_1280']:
        Image.open(O+n+'.png').save(F+'s_'+n+'.png')
