exec(open("/tmp/town/prev/sian_town.py").read().split("\nW=EVW*2; out=")[0])
rows=[]
for v,label in (('A','첫째 그림(진한 지붕 · 나무 많음)'),('B','둘째 그림(옅고 흐림 · 뒤에 언덕)')):
    globals()['FAR']=[L(f'/tmp/town/far/{v}/s13/tfar_{c}.png') for c in 'abc']; globals()['FAR']=[p.resize((480,p.height//2),Image.LANCZOS) for p in FAR]
    rows.append((label,[new6(s,i) for s,i in ((500,0),(1700,9))]))
W=EVW*2; out=Image.new('RGB',(W*2+10,(EVH*2+34)*2),(24,24,28)); d=ImageDraw.Draw(out)
for r,(label,frs) in enumerate(rows):
    y=r*(EVH*2+34); d.text((10,y+4),label+' · 1.3배',fill=(230,230,230),font=F)
    for c,f in enumerate(frs): out.paste(f.resize((W,EVH*2),Image.LANCZOS).convert('RGB'),(c*(W+10),y+32))
out.save('/tmp/town/prev/먼마을_두그림_견줌_13.png')
