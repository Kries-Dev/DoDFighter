#!/usr/bin/env python3
"""Base drawing -> clean guard pose for AutoSprite: python3 tools/make_guard.py raw/x/a.png raw/x/guard.png [height share] """
import sys; sys.path.insert(0,'/home/claude/esr')
import numpy as np,cv2; from fast import up
src,out,k=sys.argv[1],sys.argv[2],float(sys.argv[3]) if len(sys.argv)>3 else .55
i=cv2.imread(src); m=cv2.morphologyEx((i.min(2)<225).astype('uint8'),cv2.MORPH_OPEN,np.ones((4,4),'uint8')); ys,xs=np.where(m); y0,y1,x0,x1=ys.min(),ys.max(),xs.min(),xs.max()
foot=xs[ys>y1-(y1-y0)*.12]; mid=(foot.min()+foot.max())/2
c=i[max(0,y0-6):y1+8,max(0,x0-8):x1+8]; S=1400; h=int(S*k*c.shape[0]/(y1-y0)); w=int(c.shape[1]*h/c.shape[0]); b=cv2.resize(up(c[...,::-1]),(w,h),interpolation=cv2.INTER_AREA)[...,::-1]
b=np.where((b.min(2)>236)[...,None],255,b).astype('uint8'); W=np.full((S,S,3),255,'uint8'); X=int(S/2-(mid-max(0,x0-8))*w/c.shape[1]); X=min(max(10,X),S-w-10); Y=int(S*.878)-h+int(8*h/c.shape[0]); W[Y:Y+h,X:X+w]=b; cv2.imwrite(out,W); print(out,w,h,X,Y)
