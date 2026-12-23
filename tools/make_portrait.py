#!/usr/bin/env python3
"""Menu portrait from a base drawing on white: python3 tools/make_portrait.py SRC OUT X Y W  (window of the drawing, as shares of the figure's box)"""
import sys,cv2,numpy as np
src,out=sys.argv[1:3]; fx,fy,fw=map(float,sys.argv[3:6]); i=cv2.imread(src); g=(i.min(2)>240).astype('uint8'); n,l,st,_=cv2.connectedComponentsWithStats(g); bg=np.zeros_like(g); H,W=g.shape
for q in range(1,n):
    if st[q,0]==0 or st[q,1]==0 or st[q,0]+st[q,2]>=W or st[q,1]+st[q,3]>=H or st[q,4]>(600 if 'raw/m' in src else 2500): bg[l==q]=1
al=cv2.GaussianBlur(cv2.erode(1-bg,np.ones((3,3),'uint8'))*255,(3,3),0); ys,xs=np.where(al>60); x0,x1,y0,y1=xs.min(),xs.max(),ys.min(),ys.max(); h=y1-y0
w=int(fw*h); t=int(w*7/6); X=int(x0+fx*(x1-x0)-w/2); Y=int(y0+fy*h); f=np.dstack([i,al]); f=cv2.copyMakeBorder(f,400,400,400,400,cv2.BORDER_CONSTANT)[Y+400:Y+400+t,X+400:X+400+w]
f=cv2.resize(f,(360,420),interpolation=cv2.INTER_AREA if w>360 else cv2.INTER_CUBIC); f[...,:3][f[...,3]==0]=40; cv2.imwrite(out,f,[cv2.IMWRITE_WEBP_QUALITY,88])
