# 5-15 로비 그림 일곱 자르기 (2026-12-02 · 유키): 마젠타를 지우고 · 테두리 6점의 분홍 기를 빼고 · 안쪽은 모두 불투명(B-9) · 지금 장식과 같은 2배 크기로
#   python3 prototype/tools/dev/lobby_cut_2026-12-02.py .   → prototype/assets/deco/
from PIL import Image
import numpy as np
from scipy import ndimage as nd
import os,sys
ROOT=sys.argv[1] if len(sys.argv)>1 else '.'
S=ROOT+'/archive/art_source/'; OUT=ROOT+'/prototype/assets/deco/'
J=[('lobby_fac_forge','fac_forge',420),('lobby_fac_herb','fac_herb',420),('lobby_fac_seer','fac_seer',420),('lobby_deco_dummy','deco_dummy',150),('lobby_deco_bench_pair','deco_bench_pair',216),('lobby_deco_locker_pair','deco_locker_pair',160),('lobby_deco_plant_pair','deco_plant_pair',159)]
def proc(src,name,W):
    a=np.array(Image.open(S+src+'_원본.png').convert('RGBA')).astype(int); R,G,B=a[...,0],a[...,1],a[...,2]
    bg=(R>150)&(B>150)&(G<np.minimum(R,B)-40)
    al=~bg; lab,n=nd.label(al); sz=nd.sum(al,lab,range(1,n+1)); keep=np.zeros(n+1,bool); keep[1:]=sz>=max(80,sz.max()*0.003); al=keep[lab]
    edge=al&~nd.binary_erosion(al,iterations=6); ex=np.clip(np.minimum(R,B)-G,0,None); f=edge&(ex>0)
    a[...,0]=np.where(f,R-ex,R); a[...,2]=np.where(f,B-ex,B)
    out1=al&~nd.binary_erosion(al,iterations=1); al=al&~(out1&(ex>30))
    a[...,3]=np.where(al,255,0)
    im=Image.fromarray(a.clip(0,255).astype('uint8'),'RGBA'); bb=im.getchannel('A').getbbox(); im=im.crop(bb)
    h=round(im.height*W/im.width); sm=im.resize((W,h),Image.LANCZOS)
    A=np.array(sm); semi=((A[...,3]>0)&(A[...,3]<250)).sum(); inner=nd.binary_erosion(A[...,3]>0,iterations=2); semi_in=(inner&(A[...,3]<250)).sum()
    sm.save(OUT+name+'.png',optimize=True); return sm.size,bb,int(semi_in)
if __name__=='__main__':
    for j in J: print(j[1],*proc(*j))
