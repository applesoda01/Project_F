# 먼 바위산 · 하늘 색으로 3할 옅게(42-77 나) — 2배 타일에 굽기
import numpy as np
from PIL import Image
k=0.3
sky=np.asarray(Image.open('/tmp/sky/fsky.png').convert('RGB').resize((400,236),Image.LANCZOS)).astype(float)[:,:200].mean(1)
for c in 'abc':
    a=np.asarray(Image.open(f'/tmp/desert/mtn/dmtn_{c}.png')).astype(float)
    g=a[...,:3].mean(2,keepdims=True); col=a[...,:3]*(1-k*0.5)+g*(k*0.5); col=col*(1-k)+sky[:,None,:]*k
    a[...,:3]=col; Image.fromarray(np.clip(a,0,255).astype('uint8'),'RGBA').save(f'/tmp/desert/mtn/h30/dmtn_{c}.png')
