# 5-14 아이콘 26장 자르기 (2026-12-02 · 유키): 판에서 칸을 찾아 자르고 · 마젠타를 지우고 · 테두리의 분홍 기를 빼고(despill) · 256 × 256에 놓음
#   python3 prototype/tools/dev/icon_cut_2026-12-02.py  → prototype/assets/icons/ (prototype/data/icons/에도 같은 것을 둠)
from PIL import Image
import numpy as np
from scipy import ndimage as nd
import os
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..','..'))
S=os.path.join(ROOT,'archive','art_source')+'/'
OUT=os.path.join(ROOT,'prototype','assets','icons')+'/'
J=[('icon_sheet_1',1,'mat_x023'),('icon_sheet_1',2,'mat_x024'),('icon_sheet_1',3,'mat_x025'),('icon_sheet_1',4,'mat_x026'),('icon_sheet_1',5,'mat_x027'),
 ('icon_sheet_1b',6,'mat_x028'),
 ('icon_sheet_2',1,'mat_x029'),('icon_sheet_2',2,'mat_x030'),('icon_sheet_2',3,'mat_x031'),('icon_sheet_2',4,'mat_x032'),('icon_sheet_2',5,'mat_x022'),('icon_sheet_2',6,'item_gift_basket'),
 ('icon_sheet_3',1,'item_sharpen'),('icon_sheet_3',2,'item_pad'),('icon_sheet_3',3,'item_mpotion'),('icon_sheet_3',4,'item_kit'),('icon_redo_seer1',0,'item_seer1'),('icon_sheet_3',6,'item_seer2'),
 ('icon_redo_x_star',0,'item_x_star'),
 ('icon_sheet_4',2,'item_x_brave'),('icon_sheet_4',3,'item_x_social'),('icon_sheet_4',4,'item_x_purse'),('icon_sheet_4',5,'item_x_quirk'),('icon_sheet_4',6,'item_x_peace'),
 ('icon_sheet_5','L','item_x_letter'),('icon_sheet_5','R','item_x_book_pierce')]
PY=490
def proc(src,cell,name,save=True):
    a=np.array(Image.open(S+src+'_원본.png').convert('RGBA')).astype(int)
    H,W=a.shape[:2]
    R0,G0,B0=a[...,0],a[...,1],a[...,2]
    bg0=(R0>150)&(B0>150)&(G0<np.minimum(R0,B0)-40)
    lab0,n0=nd.label(nd.binary_dilation(~bg0,iterations=18)); sz0=nd.sum(~bg0,lab0,range(1,n0+1))
    cl=[i+1 for i in range(n0) if sz0[i]>=sz0.max()*0.05]
    boxes=[]
    for i in cl:
        ys,xs=np.nonzero((lab0==i)&~bg0); boxes.append((ys.min(),ys.max()+1,xs.min(),xs.max()+1))
    boxes.sort(key=lambda b:(b[0]+b[1])/2); rows=[]
    for b in boxes:
        if rows and abs((b[0]+b[1])/2-(rows[-1][0][0]+rows[-1][0][1])/2)<120: rows[-1].append(b)
        else: rows.append([b])
    order=[b for r in rows for b in sorted(r,key=lambda b:b[2])]
    idx={'L':0,'R':1,0:0}.get(cell, cell-1 if isinstance(cell,int) else 0)
    y0,y1,x0,x1=order[idx]
    proc.n=len(order)
    a=a[y0:y1,x0:x1].copy(); R,G,B=a[...,0],a[...,1],a[...,2]
    bg=(R>150)&(B>150)&(G<np.minimum(R,B)-40)
    if src=='icon_sheet_1b':   # 향기 줄기: 갓 위(원본 y<480)의 분홍 점
        yy=np.arange(y0,y1)[:,None]+np.zeros((1,x1-x0),int)
        pink=(R>120)&(B>G+12)
        bg|=pink&(yy<PY)
    al=~bg
    lab,n=nd.label(al); sz=nd.sum(al,lab,range(1,n+1))
    if n:
        big=sz.max(); keep=np.zeros(n+1,bool); keep[1:]=sz>=max(60,big*0.002)
        al=keep[lab]
    al=nd.binary_fill_holes(al) & al | (al)  # no-op guard
    a[...,3]=np.where(al,255,0)
    # despill: 테두리 띠(6점)에서 마젠타 빛을 뺌
    edge=al & ~nd.binary_erosion(al,iterations=6)
    m=np.minimum(R,B); ex=np.clip(m-G,0,None)
    f=edge&(ex>0)
    a[...,0]=np.where(f,R-ex,R); a[...,2]=np.where(f,B-ex,B)
    # 가장 바깥 한 점: 분홍이 남으면 지움
    out1=al & ~nd.binary_erosion(al,iterations=1)
    a[...,3]=np.where(out1&(ex>30),0,a[...,3])
    im=Image.fromarray(a.clip(0,255).astype('uint8'),'RGBA')
    bb=im.getchannel('A').getbbox(); im=im.crop(bb)
    k=226/max(im.size); im=im.resize((max(1,round(im.width*k)),max(1,round(im.height*k))),Image.LANCZOS)
    cv=Image.new('RGBA',(256,256),(0,0,0,0)); cv.alpha_composite(im,((256-im.width)//2,(256-im.height)//2))
    A=np.array(cv); vis=A[...,3]>40; pk=(vis&(A[...,0]>150)&(A[...,2]>150)&(A[...,1]<np.minimum(A[...,0],A[...,2])-40)).sum()
    if save: cv.save(OUT+name+'.png',optimize=True)
    return cv,bb,pk
if __name__=='__main__':
    for j in J:
        cv,bb,pk=proc(*j); print(j[2],j[0],j[1],'칸수',proc.n,'bbox',bb,'남은 마젠타',pk)
