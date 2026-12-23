#!/usr/bin/env python3
"""Street: four painted panels -> upscaled, lined up, joined. python3 tools/bake_stage.py (needs raw/fx and /home/claude/esr)"""
import sys; sys.path.insert(0,'/home/claude/esr')
import numpy as np, cv2, json, os
from fast import up
os.chdir(os.path.dirname(__file__)+'/..'); R='raw/fx/'; O='src/assets/hd/'
S=6; PW=400; UP,DN=240,150                      # px per unit, panel width, units above/below the facade foot
# facade foot and curb line in the 1024 px pictures
P=[('bar',586,684),('lot',658,760),('arcade',634,746),('corner',563,686)]
W=PW*S; H=(UP+DN)*S; CURB=44*S                  # curb this far below the foot
out=np.zeros((H,W*4,4),'uint8'); prev=None
def rows(img,y0,y1,h): return cv2.resize(img[int(round(y0)):int(round(y1))],(W,h),interpolation=cv2.INTER_AREA if h<y1-y0 else cv2.INTER_CUBIC)
B=36*S                                          # ground overlap between panels
grounds=[]
for i,(n,foot,curb) in enumerate(P):
    im=cv2.imread(R+n+'.png')[:,:,::-1]; big=up(im); f,c=foot*4,curb*4; u=4096/PW
    top=f-UP*u
    if top<0: big=np.concatenate([cv2.flip(big[:int(-top)+1],0),big]); f-=top; c-=top; f=int(round(f)); c=int(round(c)); top=0
    fac=rows(big,f-UP*u,f,UP*S).astype(np.float32); a=np.full(fac.shape[:2],255.,np.float32)
    if n=='lot':
        r,g,b=fac[...,0],fac[...,1],fac[...,2]; m=np.maximum(r,b); a=255*(1-np.clip((g-m-24)/90,0,1)); fac[...,1]=np.minimum(g,m+6+0*g)
    gr=np.concatenate([rows(big,f,c,CURB),rows(big,c,min(len(big),c+(DN*S-CURB)/S*u),DN*S-CURB)])
    out[:UP*S,i*W:(i+1)*W,:3]=np.clip(fac,0,255); out[:UP*S,i*W:(i+1)*W,3]=a; grounds.append(gr.astype(np.float32)); print(n)
# ground: neighbours fade into each other (mirrored edge under the fade)
for i,g in enumerate(grounds):
    row=g.copy()
    if i<3: w=np.linspace(0,.5,B)[None,:,None]; w=w*w*(3-2*w); row[:,W-B:]=g[:,W-B:]*(1-w)+grounds[i+1][:,:B][:,::-1]*w
    if i>0: w=np.linspace(.5,0,B)[None,:,None]; w=w*w*(3-2*w); row[:,:B]=g[:,:B]*(1-w)+grounds[i-1][:,W-B:][:,::-1]*w
    out[UP*S:,i*W:(i+1)*W,:3]=np.clip(row,0,255); out[UP*S:,i*W:(i+1)*W,3]=255
# a drain pipe with its shadow covers each facade seam
bar=out[:UP*S,:W]; x0,x1=int(446/900*W),int(464/900*W); pipe=bar[:,x0:x1].copy(); pw=x1-x0
for s in (W,2*W,3*W):
    sh=np.ones(pw*3); k=np.abs(np.arange(pw*3)-pw*1.5)/(pw*1.5); sh=.35+.65*np.clip(k*1.3-.3,0,1)
    o=out[:UP*S,s-pw*3//2:s-pw*3//2+pw*3]; o[...,:3]=(o[...,:3]*sh[None,:,None]).astype('uint8'); o=out[:UP*S,s-pw//2:s-pw//2+pw]; o[...]=pipe; o[...,3]=255
for i in range(4):
    t=out[:,i*W:(i+1)*W]; cv2.imwrite(O+f'street{i}.webp',cv2.cvtColor(t,cv2.COLOR_RGBA2BGRA),[cv2.IMWRITE_WEBP_QUALITY,84])
sky=up(cv2.imread(R+'skyline.png')[:512,:,::-1])
cv2.imwrite(O+'skyline.webp',cv2.cvtColor(cv2.resize(sky,(3072,1536),interpolation=cv2.INTER_AREA),cv2.COLOR_RGB2BGR),[cv2.IMWRITE_WEBP_QUALITY,80])
p=out.copy(); p[p[...,3]<128]=(120,60,160,255); cv2.imwrite('/tmp/street.png',cv2.cvtColor(cv2.resize(p[...,:3],(3200,780),interpolation=cv2.INTER_AREA),cv2.COLOR_RGB2BGR))
cv2.imwrite('/tmp/sky.png',cv2.cvtColor(cv2.resize(sky,(1600,800)),cv2.COLOR_RGB2BGR))
