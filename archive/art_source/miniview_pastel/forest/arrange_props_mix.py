from PIL import Image
C='/tmp/props/cut2/'; K0=0.876; KT=K0*1.6; KS=K0*1.3
TREES={0,1,9,15,16}
TILES=[[(0,20),(6,640),(23,800)],
       [(11,20),(1,300),(12,600),(3,790)],
       [(9,60),(18,850)],
       [(17,30),(16,320),(4,560)],
       [(15,40),(20,640),(5,780)],
       [(14,20),(1,560),(24,820)],
       [(21,30),(16,300),(22,560),(7,820)]]
H=284   # 화면 위 끝까지만(바닥선 SURF-8 = 142px × 2)
for n,items in enumerate(TILES):
    full=Image.new('RGBA',(960,480))
    for k,x in sorted(items,key=lambda it: it[0] not in TREES):
        im=Image.open(C+f'p{k:02d}.png'); K=KT if k in TREES else KS
        im=im.resize((round(im.width*K),round(im.height*K)),Image.LANCZOS)
        assert 5<=x and x+im.width<=955,(n,k,x+im.width)
        full.alpha_composite(im,(x,480-im.height))
    t=full.crop((0,480-H,960,480)); t.save(f'final/fprops_{n+1}.png')
    print(n+1,'ok')
