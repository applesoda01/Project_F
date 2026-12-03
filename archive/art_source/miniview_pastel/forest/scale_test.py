import sys
from PIL import Image
C='/tmp/props/cut2/'; K0=0.876
TILES={'a':[(0,40),(6,470),(3,620),(10,800)],'b':[(11,30),(9,260),(20,830)],'c':[(17,40),(1,260),(13,420),(14,560)],'d':[(15,60),(19,480),(22,700)]}
TREES={0,1,9,15,16}
def build(S,ST=None):
    ST=ST or S; H=round(300*max(S,ST)); out=[]
    for name,items in TILES.items():
        ims=[]
        for k,x0 in items:
            K=K0*(ST if k in TREES else S); im=Image.open(C+f'p{k:02d}.png'); im=im.resize((round(im.width*K),round(im.height*K)),Image.LANCZOS); ims.append((im,x0))
        order=sorted(range(len(ims)),key=lambda i:-ims[i][0].width*ims[i][0].height)
        used=[]; t=Image.new('RGBA',(960,H))
        for i in order:
            im,x0=ims[i]; w=im.width
            for dx in sorted(range(-960,960,10),key=abs):
                xx=x0+dx
                if xx<5 or xx+w>955: continue
                if all(xx+w+16<=a or xx>=b+16 for a,b in used): break
            else: continue
            used.append((xx,xx+w)); t.alpha_composite(im,(xx,H-im.height))
        out.append(t)
    return out,H
