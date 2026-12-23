#!/usr/bin/env python3
"""Walk clips -> outlines only, for the people behind the windows. 12 frames a row, 144x192 each, feet at y 184."""
import cv2, json, numpy as np, os
os.chdir(os.path.dirname(os.path.abspath(__file__))+'/..'); rows=[]
for n in ('walkw','walkm'):
    im=cv2.imread(f'raw/b/{n}.png',-1); at=json.load(open(f'raw/b/{n}.json'))['frames']; F=[im[at[str(k)]['y']:at[str(k)]['y']+256,at[str(k)]['x']:at[str(k)]['x']+256,3] for k in range(len(at))]
    s=[(float(np.abs(F[0].astype(int)-F[p]).mean()),p) for p in range(18,min(40,len(F)))]; per=min(s)[1]; print(n,'loop',per,min(s))
    ys,xs=np.where(F[0]>128); top,bot=ys.min(),max(np.where(f>128)[0].max() for f in F); k=174/(bot-top); cx=np.mean([np.where(f[:128]>128)[1].mean() for f in F]); row=[]
    for i in range(12):
        f=F[round(i*per/12)]; M=np.float32([[k,0,72-cx*k],[0,k,184-bot*k]]); row.append(cv2.warpAffine(f,M,(144,192),flags=cv2.INTER_CUBIC))
    rows.append(np.hstack(row))
g=np.vstack(rows); cv2.imwrite('src/assets/hd/folk.webp',cv2.merge([g,g,g]),[cv2.IMWRITE_WEBP_QUALITY,80]); cv2.imwrite('/tmp/folk.png',g); print(g.shape,os.path.getsize('src/assets/hd/folk.webp'))
