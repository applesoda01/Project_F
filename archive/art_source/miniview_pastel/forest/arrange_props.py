import numpy as np, json
from PIL import Image
C='/tmp/props/cut2/'; K=0.876
def P(k): return Image.open(C+f'p{k:02d}.png')
p24=P(24); p25=P(25); m=json.load(open(C+'meta.json'))
a,b=m[24],m[25]; x0=min(a['x'],b['x']); y0=min(a['y'],b['y']); x1=max(a['x']+a['w'],b['x']+b['w']); y1=max(a['bottom'],b['bottom'])
g=Image.new('RGBA',(x1-x0,y1-y0)); g.alpha_composite(p24,(a['x']-x0,a['y']-y0)); g.alpha_composite(p25,(b['x']-x0,b['y']-y0)); g.save(C+'p24.png')
TILES={'a':[(0,40),(6,470),(3,620),(10,800)],
       'b':[(11,30),(9,260),(20,830)],
       'c':[(17,40),(1,260),(13,420),(14,560)],
       'd':[(15,60),(19,480),(22,700)]}
H=300
for name,items in TILES.items():
    t=Image.new('RGBA',(960,H))
    for k,x in items:
        im=P(k); im=im.resize((round(im.width*K),round(im.height*K)),Image.LANCZOS)
        assert x+im.width<=955, (name,k,x+im.width)
        t.alpha_composite(im,(x,H-im.height))
    t.save(f'/tmp/props/fprops_{name}.png')
print('ok')
