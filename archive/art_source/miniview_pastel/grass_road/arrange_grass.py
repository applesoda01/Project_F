from PIL import Image
SRC={'F':('/tmp/props/cut2/',0.876*1.3,0.876*1.6),'T':('/tmp/trail/props/cut/',0.89,1.2),'W':('/tmp/water/props/cut/',0.85,1.0)}
TREE={('T',9),('T',10),('W',2),('W',0)}
TILES=[[('T',9),('F',6),('T',3),('F',20)],
       [('F',2),('T',25),('F',11),('T',11)],
       [('W',2),('F',24),('T',14)],
       [('T',3),('F',7),('W',13),('T',22)],
       [('F',3),('T',8),('F',19),('W',20)],
       [('T',10),('T',21),('F',23)],
       [('F',21),('T',23),('T',26),('F',6)]]
def load(s,k):
    d,KS,KT=SRC[s]; im=Image.open(d+f'p{k:02d}.png'); K=KT if (s,k) in TREE else KS
    return im.resize((round(im.width*K),round(im.height*K)),Image.LANCZOS)
for n,items in enumerate(TILES):
    ims=[load(*it) for it in items]; tot=sum(i.width for i in ims); gap=(940-tot)/len(ims); assert gap>=12,(n,tot)
    full=Image.new('RGBA',(960,480)); x=10+gap/2; pos=[]
    for it,im in zip(items,ims): pos.append((it,int(x),im)); x+=im.width+gap
    for it,x,im in sorted(pos,key=lambda p:p[0] not in TREE): full.alpha_composite(im,(x,480-im.height))
    full.crop((0,480-284,960,480)).save(f'final/gprops_{n+1}.png'); print(n+1,tot,round(gap))
sheet=Image.new('RGBA',(960,284*7),(205,228,240,255))
for n in range(7): sheet.alpha_composite(Image.open(f'final/gprops_{n+1}.png'),(0,n*284))
sheet.convert('RGB').resize((480,142*7)).save('목록.png')
