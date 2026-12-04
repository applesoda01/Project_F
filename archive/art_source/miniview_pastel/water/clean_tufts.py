import numpy as np
from PIL import Image
from scipy import ndimage as ndi
for c in 'abc':
    p=f'/tmp/water/out/wground_{c}.png'; a=np.asarray(Image.open(p)).copy()
    al=a[...,3]; H=al.shape[0]
    top=np.array([np.argmax(al[:,x]>200) for x in range(al.shape[1])]); body=int(np.percentile(top,70))   # 몸통(덩이) 윗선
    reg=al[:body]>0
    op=ndi.binary_opening(reg,iterations=1)            # 1 ~ 2px 가는 줄 지움
    lab,n=ndi.label(op); sizes=ndi.sum(op,lab,range(1,n+1))
    keep=np.isin(lab,[i+1 for i,s in enumerate(sizes) if s>=80])
    # 아래 덩이와 붙은 것은 살림
    keep|=ndi.binary_propagation(reg&ndi.binary_dilation(keep,iterations=1),mask=reg)&keep
    al2=al.copy(); al2[:body]=np.where(keep,al[:body],0)
    # 남은 둘레의 붉은 기를 초록 쪽으로
    rgb=a[...,:3].astype(int); m=np.minimum(rgb[...,0],rgb[...,2]); ex=np.clip(m-rgb[...,1],0,None)
    rgb[...,0]-=ex; rgb[...,2]-=ex
    a[...,:3]=np.clip(rgb,0,255); a[...,3]=al2
    Image.fromarray(a,'RGBA').save(p); print(c,'body',body,'removed',int((al[:body]>0).sum()-(al2[:body]>0).sum()))
T=[Image.open(f'/tmp/water/out/wground_{c}.png') for c in 'abc']
order='ABCACB'; H=T[0].height; st=Image.new('RGBA',(960*6,H),(205,228,240,255))
for i,ch in enumerate(order): st.alpha_composite(T['ABC'.index(ch)],(i*960,0))
st=st.convert('RGB'); z=Image.new('RGB',(5*270,H*2),(18,18,22))
for j,i in enumerate(range(1,6)): z.paste(st.crop((i*960-65,0,i*960+65,H)).resize((260,H*2),Image.NEAREST),(j*270,0))
z.save('/tmp/water/이음매_확대3.png'); st.resize((2880,H//2)).save('/tmp/water/전체.png')
