#!/usr/bin/env python3
"""Finds the cleanest full stride in a walk or run clip: python3 tools/find_loop.py raw/m/walk N [min max]"""
import sys,json,cv2,numpy as np
p,n=sys.argv[1],int(sys.argv[2]); lo,hi=(int(sys.argv[3]),int(sys.argv[4])) if len(sys.argv)>4 else (14,44)
im=cv2.imread(p+'.png',cv2.IMREAD_UNCHANGED); at=json.load(open(p+'.json'))['frames']; F=[]
for k in range(len(at)):
    r=at[str(k)]; f=im[r['y']:r['y']+r['h'],r['x']:r['x']+r['w']].astype(np.float32); f=f[...,:3]*f[...,3:]/255; F.append(cv2.resize(f[int(r['h']*.55):],(128,58),interpolation=cv2.INTER_AREA))
D=np.array([[np.abs(a-b).mean() for b in F] for a in F]); best=[]
for s in range(8,len(F)-lo):
    for L in range(lo,min(hi,len(F)-4-s)):
        # both ends alike and moving alike, but the middle different
        best.append((D[s,s+L]+D[s+1,min(s+L+1,len(F)-1)]-.25*max(D[s,s:s+L]),s,L))
best.sort(); print(p,[(round(float(c),2),s,L) for c,s,L in best[:5]]); c,s,L=best[0]; print([round(s+i*L/n) for i in range(n)])
