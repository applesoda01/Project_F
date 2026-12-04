from PIL import Image
C='/tmp/outs/props/cut/'; KT=1.24; KS=0.74; TREES={5,13}
TILES=[[0,4,12,9],[1,2,8,11],[5,3,6],[14,17,10],[7,16,18,15],[13,12,4],[1,18,6,11]]
def load(k):
    im=Image.open(C+f'p{k:02d}.png'); K=KT if k in TREES else KS
    return im.resize((round(im.width*K),round(im.height*K)),Image.LANCZOS)
for n,items in enumerate(TILES):
    ims=[load(k) for k in items]; tot=sum(i.width for i in ims); gap=(940-tot)/len(ims)
    assert gap>=12,(n,tot)
    full=Image.new('RGBA',(960,480)); x=10+gap/2; pos=[]
    for k,im in zip(items,ims): pos.append((k,int(x),im)); x+=im.width+gap
    for k,x,im in sorted(pos,key=lambda p:p[0] not in TREES): full.alpha_composite(im,(x,480-im.height))
    full.crop((0,480-284,960,480)).save(f'final/oprops_{n+1}.png'); print(n+1,tot,round(gap))
