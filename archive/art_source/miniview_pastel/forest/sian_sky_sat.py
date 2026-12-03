exec(open('/tmp/sky/prev/sian_sky.py').read().split("\nif __name__")[0])
rows=[]
for f,label in (('fsky.png','지금(받은 그대로)'),('fsky_s80.png','채도 2할 낮춤'),('fsky_s65.png','채도 3할 5푼 낮춤'),('fsky_s50.png','채도 절반')):
    SKY=L('/tmp/sky/'+f); SKY=SKY.resize((SKY.width//2,118),Image.LANCZOS)
    rows.append((label,[new6(s,i) for s,i in ((500,0),(1200,24))]))
W=EVW*2; out=Image.new('RGB',(W*2+10,(EVH*2+34)*4),(24,24,28)); d=ImageDraw.Draw(out)
for r,(label,frs) in enumerate(rows):
    y=r*(EVH*2+34); d.text((10,y+4),label,fill=(230,230,230),font=F)
    for c,fr in enumerate(frs): out.paste(fr.resize((W,EVH*2),Image.LANCZOS).convert('RGB'),(c*(W+10),y+32))
out.save('/tmp/sky/prev/하늘_채도_견줌.png')
