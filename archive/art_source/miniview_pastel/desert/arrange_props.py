from PIL import Image
C='/tmp/desert/props/cut/'; KT=1.1; KS=0.95; TREES={0,17,1,2,18,19}
TILES=[[1,5,9,14],[0,15,13,16],[20,6,22],[2,11,4],[12,21,10,8],[17,7,23],[18,3,25,19]]
def load(k):
    im=Image.open(C+f'p{k:02d}.png'); K=KT if k in TREES else KS
    return im.resize((round(im.width*K),round(im.height*K)),Image.LANCZOS)
for n,items in enumerate(TILES):
    ims=[load(k) for k in items]; tot=sum(i.width for i in ims); gap=(940-tot)/len(ims)
    assert gap>=12,(n,tot)
    full=Image.new('RGBA',(960,480)); x=10+gap/2; pos=[]
    for k,im in zip(items,ims): pos.append((k,int(x),im)); x+=im.width+gap
    for k,x,im in sorted(pos,key=lambda p:p[0] not in TREES): full.alpha_composite(im,(x,480-im.height))
    full.crop((0,480-284,960,480)).save(f'final/dprops_{n+1}.png'); print(n+1,tot,round(gap))
