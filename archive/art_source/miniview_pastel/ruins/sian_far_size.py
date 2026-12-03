exec(open("/tmp/ruins/prev/sian_ruins_far.py").read().split("\nW=EVW*2; out=")[0])
rows=[]
for d_,label in (('/tmp/ruins/far','지금 시안'),('/tmp/ruins/far/s1.3','1.3배'),('/tmp/ruins/far/s1.6','1.6배')):
    FAR=[L(f'{d_}/rfar_{c}.png') for c in 'abc']; FAR=[p.resize((480,p.height//2),Image.LANCZOS) for p in FAR]
    import numpy as np
    a=np.asarray(FAR[0])[...,3]; top=min(np.argmax(a[:,x]>128) for x in range(480) if a[:,x].max()>128)
    rows.append((f'{label} — 가장 높은 탑이 화면 위에서 {SURF-8-FAR[0].height+top}px',[new6(s,i) for s,i in ((500,0),(900,8))]))
W=EVW*2; out=Image.new('RGB',(W*2+10,(EVH*2+34)*3),(24,24,28)); d=ImageDraw.Draw(out)
for r,(label,frs) in enumerate(rows):
    y=r*(EVH*2+34); d.text((10,y+4),label,fill=(230,230,230),font=F)
    for c,f in enumerate(frs): out.paste(f.resize((W,EVH*2),Image.LANCZOS).convert('RGB'),(c*(W+10),y+32))
out.save('/tmp/ruins/prev/먼유적_크기_견줌.png')
