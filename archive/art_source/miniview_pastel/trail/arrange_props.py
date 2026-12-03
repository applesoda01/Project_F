from PIL import Image
C='/tmp/trail/props/cut/'; KT=1.2; KS=0.89
TREES={0,9,10}
TILES=[[(20,20),(1,380),(23,540),(14,720)],
       [(9,30),(3,430),(6,680)],
       [(2,40),(13,200),(7,340),(4,560),(21,760)],
       [(0,40),(17,470),(25,680),(18,830)],
       [(15,20),(24,176),(11,420),(19,700),(16,830)],
       [(10,60),(5,330),(26,560),(8,760)],
       [(1,60),(6,260),(20,470),(22,830)]]
for n,items in enumerate(TILES):
    full=Image.new('RGBA',(960,480))
    for k,x in sorted(items,key=lambda it: it[0] not in TREES):
        im=Image.open(C+f'p{k:02d}.png'); K=KT if k in TREES else KS
        im=im.resize((round(im.width*K),round(im.height*K)),Image.LANCZOS)
        assert 5<=x and x+im.width<=955,(n,k,x+im.width)
        full.alpha_composite(im,(x,480-im.height))
    full.crop((0,480-284,960,480)).save(f'final/tprops_{n+1}.png'); print(n+1,'ok')
