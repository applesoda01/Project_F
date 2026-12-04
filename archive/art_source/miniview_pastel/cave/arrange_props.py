from PIL import Image
C='/tmp/cave/props/cut/'; KT=1.15; KS=1.15; TREES={0,1,3,8,9,17,18,20,10}
TILES=[[0,13,2,16],[3,22,20],[1,19,4],[10,14,9],[8,6,11,23],[17,21,12],[18,5,7]]
def load(k):
    im=Image.open(C+f'p{k:02d}.png'); K=KT if k in TREES else KS
    return im.resize((round(im.width*K),round(im.height*K)),Image.LANCZOS)
for n,items in enumerate(TILES):
    ims=[load(k) for k in items]; tot=sum(i.width for i in ims); gap=(940-tot)/len(ims)
    assert gap>=12,(n,tot)
    full=Image.new('RGBA',(960,480)); x=10+gap/2; pos=[]
    for k,im in zip(items,ims): pos.append((k,int(x),im)); x+=im.width+gap
    for k,x,im in sorted(pos,key=lambda p:p[0] not in TREES): full.alpha_composite(im,(x,480-im.height))
    full.crop((0,480-284,960,480)).save(f'final/cprops_{n+1}.png'); print(n+1,tot,round(gap))
