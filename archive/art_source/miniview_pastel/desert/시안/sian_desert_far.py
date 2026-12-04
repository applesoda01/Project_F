exec(open("/tmp/desert/prev/sian_desert_props.py").read().split("\nW=EVW*2; sheet=")[0])
FAR=[L(f'/tmp/desert/far/dfar_{c}.png') for c in 'abc']; FAR=[p.resize((480,p.height//2),Image.LANCZOS) for p in FAR]
W=EVW*2; out=Image.new('RGB',(W,EVH*2+34),(24,24,28)); d=ImageDraw.Draw(out)
d.text((10,4),'사막 — ③ 먼 모래 언덕(새 · 1.3배) · ②는 아직',fill=(230,230,230),font=F); out.paste(new6(500,0).resize((W,EVH*2),Image.LANCZOS).convert('RGB'),(0,32))
out.save('/tmp/desert/prev/사막_먼언덕.png')
