import sys
exec(open('/tmp/mtn/prev/sian_mtn.py').read().split("\nif __name__")[0])
import numpy as np
rows=[]
for d_,label in (('/tmp/mtn','지금 시안'),('/tmp/mtn/s1.3','1.3배'),('/tmp/mtn/s1.6','1.6배')):
    MT=[L(f'{d_}/fmtn_{c}.png') for c in 'abc']; MT=[p.resize((480,p.height//2),Image.LANCZOS) for p in MT]
    a=np.asarray(MT[0])[...,3]; top=min(np.argmax(a[:,x]>128) for x in range(480) if a[:,x].max()>128); peak=118-MT[0].height+top
    rows.append((f'{label} — 가장 높은 봉우리가 화면 위에서 {peak}px',[new5(s,i) for s,i in ((500,0),(600,6))]))
W=EVW*2; out=Image.new('RGB',(W*2+10,(EVH*2+34)*3),(24,24,28)); d=ImageDraw.Draw(out)
for r,(label,frs) in enumerate(rows):
    y=r*(EVH*2+34); d.text((10,y+4),label,fill=(230,230,230),font=F)
    for c,f in enumerate(frs): out.paste(f.resize((W,EVH*2),Image.LANCZOS).convert('RGB'),(c*(W+10),y+32))
out.save('/tmp/mtn/prev/먼산_크기_견줌.png')
