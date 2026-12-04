exec(open("/tmp/desert/prev/sian_desert_ground.py").read().split("\nW=EVW*2; out=")[0])
PR=[L(f'/tmp/desert/props/final/dprops_{n}.png').resize((480,142),Image.LANCZOS) for n in range(1,8)]
W=EVW*2; sheet=Image.new('RGB',(W+10,(EVH+24)*5),(24,24,28)); d=ImageDraw.Draw(sheet); F2=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',14)
for n,i in enumerate(range(0,400,40)):
    x=(n%2)*(EVW+10); y=(n//2)*(EVH+24); sheet.paste(new6(i*10,i).convert('RGB'),(x,y+22)); d.text((x+4,y+2),f'사막 {n+1}번 칸(②③은 아직)',fill=(230,230,230),font=F2)
sheet.save('/tmp/desert/prev/사막_흘러감_10칸.png')
